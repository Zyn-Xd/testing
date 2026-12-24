import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { shortDay, todayIn } from "../bookings/days";
import { getCore } from "../core";
import { day, type Input, oneOf, text, whole } from "../input";
import { tellModel, untell } from "../me/news";
import type { AccountVisit } from "../me/visit";
import { logged } from "../orgs";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { Member } from "../types";
import { areas, type LevelRow } from "./rules";

/* A model's development plan. What the agency writes stays with the agency until it's shared. */

const MOST = { goals: 100, notes: 500, levels: 1000, feedback: 500 };
const NOTES_SHOWN = 100;
const PAGE = "training/plan";

export type Goal = { id: string; title: string; detail: string; by_on: string | null; done_on: string | null };
export type Note = { id: string; side: "agency" | "model"; shared: 0 | 1; user_id: string | null; who: string; body: string; created_at: number };
export type Feedback = { id: string; about: string; went_well: string; to_try: string; shared_at: number | null; created_at: number };
export type Plan = { goals: Goal[]; notes: Note[]; levels: LevelRow[]; feedback: Feedback[]; show_levels: 0 | 1 };

/** The whole plan, or only what the model may see of it. */
async function loadPlan(orgId: string, modelId: string, all: 0 | 1): Promise<Plan> {
  const [goals, notes, levels, feedback, shows] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(`SELECT id, title, detail, by_on, done_on FROM training_goals WHERE org_id = ? AND model_id = ? ORDER BY done_on IS NOT NULL, done_on DESC, by_on IS NULL, by_on, created_at LIMIT ${MOST.goals}`).bind(orgId, modelId),
    env.DB.prepare(`SELECT id, side, shared, user_id, who, body, created_at FROM training_notes WHERE org_id = ?1 AND model_id = ?2 AND (?3 = 1 OR shared = 1 OR side = 'model') ORDER BY created_at DESC, rowid DESC LIMIT ${NOTES_SHOWN}`).bind(orgId, modelId, all),
    env.DB.prepare(`SELECT id, area, name, level, set_on FROM training_levels WHERE org_id = ?1 AND model_id = ?2 AND (?3 = 1 OR EXISTS (SELECT 1 FROM training_plans p WHERE p.model_id = ?2 AND p.show_levels = 1)) ORDER BY set_on DESC, created_at DESC LIMIT ${MOST.levels}`).bind(orgId, modelId, all),
    env.DB.prepare(`SELECT id, about, went_well, to_try, shared_at, created_at FROM training_feedback WHERE org_id = ?1 AND model_id = ?2 AND (?3 = 1 OR shared_at IS NOT NULL) ORDER BY created_at DESC, rowid DESC LIMIT ${NOTES_SHOWN}`).bind(orgId, modelId, all),
    env.DB.prepare("SELECT show_levels FROM training_plans WHERE org_id = ? AND model_id = ?").bind(orgId, modelId),
  ]);
  return { goals: goals.results as Goal[], notes: notes.results as Note[], levels: levels.results as LevelRow[], feedback: feedback.results as Feedback[], show_levels: shows.results[0]?.show_levels === 1 ? 1 : 0 };
}
export const planOf = (member: Member, modelId: string) => loadPlan(member.org.id, modelId, 1);
export const ownPlan = ({ org_id, model_id }: AccountVisit) => loadPlan(org_id, model_id, 0);

/** The model a plan belongs to, as long as they haven't left. */
async function trainee(member: Member, id: string) {
  const model = await getCore("models", member.org.id, id);
  if (model.status === "archived") throw new Refuse(409, "This model is archived. Bring them back first.");
  return model;
}
type Table = "training_goals" | "training_notes" | "training_levels" | "training_feedback";
async function find<T>(member: Member, table: Table, id: string) {
  const row = await env.DB.prepare(`SELECT x.*, m.name AS model FROM ${table} x JOIN models m ON m.id = x.model_id WHERE x.id = ? AND x.org_id = ?`).bind(id, member.org.id).first<T & { id: string; model_id: string; model: string }>();
  if (!row) throw new Refuse(404, "That isn’t in the plan any more.");
  return row;
}
/** Adds a row while there's room. `values` go to the columns named, after the id, workspace and model. */
async function insert(table: Table, most: number, orgId: string, modelId: string, values: Record<string, unknown>) {
  const id = newId();
  const names = Object.keys(values);
  const made = await env.DB.prepare(`INSERT INTO ${table} (id, org_id, model_id, ${names.join(", ")}) SELECT ?1, ?2, ?3, ${names.map((_, i) => `?${i + 4}`).join(", ")} WHERE (SELECT count(*) FROM ${table} WHERE model_id = ?3) < ${most} RETURNING id`).bind(id, orgId, modelId, ...Object.values(values)).first();
  if (!made) throw new Refuse(409, `There’s room for ${most} of these. Delete some old ones first.`);
  return id;
}
const remove = async (member: Member, table: Table, id: string) => {
  await env.DB.batch([env.DB.prepare(`DELETE FROM ${table} WHERE id = ? AND org_id = ?`).bind(id, member.org.id), untell(member.org.id, id)]);
};
const ticked = (value: unknown) => value === "on" || value === true;

/* Goals */

const readGoal = (input: Input) => ({ title: text(input.title, "The goal", 150), detail: text(input.detail, "The details", 1000, false), by_on: day(input.by_on, "The date", false) });
export async function addGoal(member: Member, modelId: string, input: Input) {
  const model = await trainee(member, modelId);
  const goal = readGoal(input);
  const id = await insert("training_goals", MOST.goals, member.org.id, model.id, { ...goal, created_at: Date.now() });
  await env.DB.batch([tellModel(member.org.id, model.id, `A new goal: ${goal.title}`, PAGE, id), logged(member, "added a goal for", model.name, model.id)]);
  return id;
}
/** With only `done`, marks it as reached or not. Otherwise saves the whole goal. */
export async function changeGoal(member: Member, id: string, input: Input) {
  const goal = await find<Goal>(member, "training_goals", id);
  if (typeof input.done === "boolean") {
    await env.DB.batch([
      env.DB.prepare("UPDATE training_goals SET done_on = ? WHERE id = ? AND org_id = ?").bind(input.done ? todayIn(member.org.timezone) : null, id, member.org.id),
      untell(member.org.id, id),
      ...(input.done ? [tellModel(member.org.id, goal.model_id, `Goal reached: ${goal.title}`, PAGE, id)] : []),
    ]);
    return;
  }
  const { title, detail, by_on } = readGoal(input);
  await env.DB.prepare("UPDATE training_goals SET title = ?, detail = ?, by_on = ? WHERE id = ? AND org_id = ?").bind(title, detail, by_on, id, member.org.id).run();
}
export async function removeGoal(member: Member, id: string) {
  await find(member, "training_goals", id);
  await remove(member, "training_goals", id);
}

/* Notes */

const NOTE_NEWS = "A new note on your plan";
export async function addNote(member: Member, modelId: string, input: Input) {
  const model = await trainee(member, modelId);
  const shared = ticked(input.shared) ? 1 : 0;
  const id = await insert("training_notes", MOST.notes, member.org.id, model.id, { side: "agency", shared, user_id: member.user.id, who: member.user.name, body: text(input.body, "The note", 4000), created_at: Date.now() });
  if (shared) await tellModel(member.org.id, model.id, NOTE_NEWS, PAGE, id).run();
  return id;
}
/** Shows one of the agency's notes to the model, or hides it again. */
export async function shareNote(member: Member, id: string, input: Input) {
  const note = await find<Note>(member, "training_notes", id);
  if (note.side === "model") throw new Refuse(409, "They wrote this one, so they can always see it.");
  const shared = input.shared === true ? 1 : 0;
  if (shared === note.shared) return;
  await env.DB.batch([
    env.DB.prepare("UPDATE training_notes SET shared = ? WHERE id = ? AND org_id = ?").bind(shared, id, member.org.id),
    untell(member.org.id, id),
    ...(shared ? [tellModel(member.org.id, note.model_id, NOTE_NEWS, PAGE, id)] : []),
  ]);
}
export async function removeNote(member: Member, id: string) {
  const note = await find<Note>(member, "training_notes", id);
  if (note.side === "model") throw new Refuse(403, "They wrote this one, so only they can delete it.");
  await remove(member, "training_notes", id);
}
export async function addOwnNote(visit: AccountVisit, input: Input) {
  const id = await insert("training_notes", MOST.notes, visit.org_id, visit.model_id, { side: "model", user_id: visit.user.id, who: visit.user.name, body: text(input.body, "Your note", 4000), created_at: Date.now() });
  const path = `training/models/${visit.model_id}`;
  await env.DB.batch([
    // Several notes before anyone looked make one notice.
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ? AND path = ? AND read_at IS NULL AND text = ?").bind(visit.org_id, path, `${visit.name} added a note to their plan.`),
    notify(visit.org_id, { to: "write", text: `${visit.name} added a note to their plan.`, path, kind: "training" }),
  ]);
  return id;
}
export async function removeOwnNote({ org_id, model_id, user }: AccountVisit, id: string) {
  const gone = await env.DB.prepare("DELETE FROM training_notes WHERE id = ? AND org_id = ? AND model_id = ? AND side = 'model' AND user_id = ? RETURNING id").bind(id, org_id, model_id, user.id).first();
  if (!gone) throw new Refuse(404, "Only notes you wrote yourself can be deleted.");
}

/* Levels */

export async function setLevel(member: Member, modelId: string, input: Input) {
  const model = await trainee(member, modelId);
  const area = oneOf(input.area, areas, "What the level is for");
  const named = area === "language" || area === "skill";
  const name = named ? text(input.name, area === "language" ? "The language" : "The skill", 60) : "";
  const level = whole(Number(input.level), "The level", 1, 5);
  const today = todayIn(member.org.timezone);
  const set_on = day(input.set_on, "The date", false) ?? today;
  if (set_on > today) throw new Refuse(400, "That date hasn’t come yet.");
  // The same thing on the same day is a correction, so it replaces what was there.
  const made = await env.DB.prepare(
    `INSERT INTO training_levels (id, org_id, model_id, area, name, level, set_on, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT count(*) FROM training_levels WHERE model_id = ?3) < ${MOST.levels}
     ON CONFLICT (model_id, area, name, set_on) DO UPDATE SET level = excluded.level RETURNING id`,
  ).bind(newId(), member.org.id, model.id, area, name, level, set_on, Date.now()).first();
  if (!made) throw new Refuse(409, "There’s no room for more levels. Delete some old ones first.");
  await logged(member, "set a level for", model.name, model.id).run();
}
export async function removeLevel(member: Member, id: string) {
  await find(member, "training_levels", id);
  await remove(member, "training_levels", id);
}
export async function changePlan(member: Member, modelId: string, input: Input) {
  const model = await trainee(member, modelId);
  const show = input.show_levels === true ? 1 : 0;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO training_plans (model_id, org_id, show_levels) VALUES (?, ?, ?) ON CONFLICT (model_id) DO UPDATE SET show_levels = excluded.show_levels").bind(model.id, member.org.id, show),
    logged(member, show ? "started showing levels to" : "stopped showing levels to", model.name, model.id),
  ]);
}

/* Feedback after a job or casting */

export type Work = { value: string; name: string };
/** The jobs and castings this model was on, newest first, to say what feedback is about. */
export async function workOf({ org }: Member, modelId: string): Promise<Work[]> {
  const [jobs, castings] = await env.DB.batch<{ id: string; title: string; day: string | null }>([
    env.DB.prepare("SELECT j.id, j.title, j.starts_on AS day FROM job_models x JOIN jobs j ON j.id = x.job_id AND j.org_id = x.org_id WHERE x.org_id = ? AND x.model_id = ? AND j.status IN ('confirmed', 'done') AND j.starts_on <= ? ORDER BY j.starts_on DESC, j.id LIMIT 60").bind(org.id, modelId, todayIn(org.timezone)),
    env.DB.prepare("SELECT c.id, c.title, NULL AS day FROM castings c WHERE c.org_id = ?1 AND EXISTS (SELECT 1 FROM casting_people p WHERE p.casting_id = c.id AND p.model_id = ?2) ORDER BY c.created_at DESC, c.id LIMIT 60").bind(org.id, modelId),
  ]);
  return [
    ...jobs.results.map(({ id, title, day: on }) => ({ value: `job:${id}`, name: `Job: ${title}${on ? `, ${shortDay(on)}` : ""}` })),
    ...castings.results.map(({ id, title }) => ({ value: `casting:${id}`, name: `Casting: ${title}` })),
  ];
}
function readFeedback(input: Input) {
  const [went_well, to_try] = [text(input.went_well, "What went well", 3000, false), text(input.to_try, "What to try next", 3000, false)];
  if (!went_well && !to_try) throw new Refuse(400, "Write what went well, or what to try next time.");
  return { went_well, to_try };
}
const tellFeedback = (member: Member, modelId: string, id: string, about: string) => tellModel(member.org.id, modelId, `Feedback for you: ${about}`, `${PAGE}#feedback`, id);

export async function addFeedback(member: Member, modelId: string, input: Input) {
  const { org, user } = member;
  const model = await trainee(member, modelId);
  const [kind, workId = ""] = text(input.work, "The job or casting", 100).split(":");
  const work = kind === "job"
    ? await env.DB.prepare("SELECT j.title FROM job_models x JOIN jobs j ON j.id = x.job_id AND j.org_id = x.org_id WHERE x.org_id = ? AND x.model_id = ? AND j.id = ?").bind(org.id, model.id, workId).first<{ title: string }>()
    : await env.DB.prepare("SELECT c.title FROM castings c JOIN casting_people p ON p.casting_id = c.id WHERE c.org_id = ? AND p.model_id = ? AND c.id = ?").bind(org.id, model.id, workId).first<{ title: string }>();
  if (!work) throw new Refuse(404, `${model.name} isn’t on that job or casting.`);
  const now = Date.now();
  const shared = ticked(input.shared);
  const id = await insert("training_feedback", MOST.feedback, org.id, model.id, { ...readFeedback(input), about: work.title, job_id: kind === "job" ? workId : null, casting_id: kind === "job" ? null : workId, shared_at: shared ? now : null, user_id: user.id, created_at: now });
  await env.DB.batch([...(shared ? [tellFeedback(member, model.id, id, work.title)] : []), logged(member, shared ? "shared feedback with" : "wrote feedback about", model.name, model.id)]);
  return id;
}
/** With only `shared`, shows it to the model or hides it again. Otherwise saves the words. */
export async function changeFeedback(member: Member, id: string, input: Input) {
  const before = await find<Feedback>(member, "training_feedback", id);
  if (typeof input.shared === "boolean") {
    if (input.shared === (before.shared_at !== null)) return;
    await env.DB.batch([
      env.DB.prepare("UPDATE training_feedback SET shared_at = ? WHERE id = ? AND org_id = ?").bind(input.shared ? Date.now() : null, id, member.org.id),
      untell(member.org.id, id),
      ...(input.shared ? [tellFeedback(member, before.model_id, id, before.about)] : []),
      logged(member, input.shared ? "shared feedback with" : "stopped sharing feedback with", before.model, before.model_id),
    ]);
    return;
  }
  const { went_well, to_try } = readFeedback(input);
  await env.DB.prepare("UPDATE training_feedback SET went_well = ?, to_try = ? WHERE id = ? AND org_id = ?").bind(went_well, to_try, id, member.org.id).run();
}
export async function removeFeedback(member: Member, id: string) {
  await find(member, "training_feedback", id);
  await remove(member, "training_feedback", id);
}
