import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, items, oneOf, text, whole } from "../input";
import { untell } from "../me/news";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { copyOf, insertGuide } from "./content";
import { type Guide, type Lesson, MOST, type State, states } from "./rules";

export type GuideRow = Guide & { lessons: number; given: number; finished: number };
export async function listGuides(orgId: string, state: State) {
  const [rows, counts] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(
      `SELECT g.*, (SELECT count(*) FROM training_lessons l WHERE l.guide_id = g.id) AS lessons,
         (SELECT count(*) FROM training_given x JOIN models m ON m.id = x.model_id AND m.status <> 'archived' WHERE x.guide_id = g.id) AS given,
         (SELECT count(*) FROM training_given x JOIN models m ON m.id = x.model_id AND m.status <> 'archived' WHERE x.guide_id = g.id AND x.finished_at IS NOT NULL) AS finished
       FROM training_guides g WHERE g.org_id = ? AND g.state = ? ORDER BY g.title, g.id LIMIT ${MOST.guides}`,
    ).bind(orgId, state),
    env.DB.prepare("SELECT state, count(*) AS n FROM training_guides WHERE org_id = ? GROUP BY state").bind(orgId),
  ]);
  const found = Object.fromEntries((counts.results as { state: State; n: number }[]).map(({ state: s, n }) => [s, n]));
  return { rows: rows.results as GuideRow[], counts: Object.fromEntries(states.map((s) => [s, found[s] ?? 0])) as Record<State, number> };
}

export async function getGuide(orgId: string, id: string): Promise<Guide> {
  const guide = await env.DB.prepare("SELECT id, title, summary, state, every_new, every_days, updated_at FROM training_guides WHERE id = ? AND org_id = ?").bind(id, orgId).first<Guide>();
  if (!guide) throw new Refuse(404, "That guide doesn’t exist.");
  return guide;
}
export type LessonRow = Lesson & { blocks: number; questions: number };
export const lessonsOf = async (orgId: string, guideId: string) =>
  (await env.DB.prepare(
    `SELECT l.id, l.guide_id, l.title, l.changed_at, (SELECT count(*) FROM training_blocks b WHERE b.lesson_id = l.id) AS blocks, (SELECT count(*) FROM training_questions q WHERE q.lesson_id = l.id) AS questions
     FROM training_lessons l WHERE l.guide_id = ? AND l.org_id = ? ORDER BY l.position, l.rowid`,
  ).bind(guideId, orgId).all<LessonRow>()).results;

const readAbout = (input: Input) => [text(input.title, "The title", 120), text(input.summary, "What it’s about", 400, false)] as const;

export async function addGuide(member: Member, input: Input) {
  const [title, summary] = readAbout(input);
  return insertGuide(member, { title, summary, lessons: [] }, "made a guide");
}

/** Starts a draft with the same lessons. Who had the first one, and how far they got, stays with the first one. */
export async function copyGuide(member: Member, id: string) {
  const guide = await getGuide(member.org.id, id);
  return insertGuide(member, await copyOf(member.org.id, guide), "copied a guide");
}

export async function changeGuide(member: Member, id: string, input: Input) {
  await getGuide(member.org.id, id);
  const [title, summary] = readAbout(input);
  const every = input.every_new === "on" || input.every_new === true ? 1 : 0;
  const days = input.every_days === "" || input.every_days === null || input.every_days === undefined ? null : whole(Number(input.every_days), "The number of days", 1, 365);
  await env.DB.batch([
    env.DB.prepare("UPDATE training_guides SET title = ?, summary = ?, every_new = ?, every_days = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(title, summary, every, every ? days : null, Date.now(), id, member.org.id),
    logged(member, "changed a guide", title, id),
  ]);
}

/** Models see a published guide at once. Taking it back hides it from them, and keeps how far they got. */
export async function setState(member: Member, id: string, input: Input) {
  const guide = await getGuide(member.org.id, id);
  const state = oneOf(input.state, states, "The state");
  if (state === guide.state) return;
  if (state === "published") {
    const lessons = await lessonsOf(member.org.id, id);
    if (!lessons.length) throw new Refuse(409, "Add a lesson first.");
    const empty = lessons.find((lesson) => !lesson.blocks);
    if (empty) throw new Refuse(409, `“${empty.title}” has nothing in it yet.`);
  }
  const did = { draft: "took back a guide to draft", published: "published a guide", archived: "archived a guide" }[state];
  await env.DB.batch([
    env.DB.prepare("UPDATE training_guides SET state = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(state, Date.now(), id, member.org.id),
    ...(state === "published" ? tellGiven(member.org.id, id) : [untell(member.org.id, id)]),
    logged(member, did, guide.title, id),
  ]);
}
/** Tells everyone who has the guide and hasn't finished it. News about it was taken back while it was hidden, so nobody hears twice. */
export const tellGiven = (orgId: string, guideId: string, since = 0): Statement[] => [
  env.DB.prepare(
    `INSERT INTO model_news (id, org_id, model_id, about, text, path, created_at)
     SELECT lower(hex(randomblob(16))), x.org_id, x.model_id, g.id, substr('A guide for you: ' || g.title, 1, 300), 'training/guides/' || g.id, ?3 FROM training_given x JOIN training_guides g ON g.id = x.guide_id
     WHERE x.org_id = ?1 AND x.guide_id = ?2 AND g.state = 'published' AND x.finished_at IS NULL AND x.given_at >= ?4 AND EXISTS (SELECT 1 FROM model_accounts a WHERE a.model_id = x.model_id)`,
  ).bind(orgId, guideId, Date.now(), since),
];

/** Only for a guide nobody has started, so that nobody's progress goes with it. */
export async function deleteGuide(member: Member, id: string) {
  const guide = await getGuide(member.org.id, id);
  if (guide.state === "published") throw new Refuse(409, "Archive it first.");
  const [gone] = await env.DB.batch([
    env.DB.prepare("DELETE FROM training_guides WHERE id = ?1 AND org_id = ?2 AND state <> 'published' AND NOT EXISTS (SELECT 1 FROM training_done d JOIN training_given x ON x.id = d.given_id WHERE x.guide_id = ?1) RETURNING id").bind(id, member.org.id),
    env.DB.prepare("DELETE FROM model_news WHERE org_id = ?1 AND about = ?2 AND NOT EXISTS (SELECT 1 FROM training_guides WHERE id = ?2)").bind(member.org.id, id),
  ]);
  if (!gone.results.length) throw new Refuse(409, "Someone has read part of it, and that would be lost. Keep it archived instead.");
  await logged(member, "deleted a guide", guide.title).run();
}

/* Lessons */

export async function getLesson(orgId: string, id: string): Promise<Lesson & { guide: string; state: State }> {
  const lesson = await env.DB.prepare("SELECT l.id, l.guide_id, l.title, l.changed_at, g.title AS guide, g.state FROM training_lessons l JOIN training_guides g ON g.id = l.guide_id WHERE l.id = ? AND l.org_id = ?").bind(id, orgId).first<Lesson & { guide: string; state: State }>();
  if (!lesson) throw new Refuse(404, "That lesson doesn’t exist.");
  return lesson;
}
const guideChanged = (guideId: string) => env.DB.prepare("UPDATE training_guides SET updated_at = ? WHERE id = ?").bind(Date.now(), guideId);
/** Notes that what a lesson says has changed, for those who read it before. */
export const lessonChanged = ({ id, guide_id }: Lesson) => [env.DB.prepare("UPDATE training_lessons SET changed_at = ? WHERE id = ?").bind(Date.now(), id), guideChanged(guide_id)];
/** For a lesson called l: whether there's anything in it. One that was only just added stays out of a model's sight until there is. */
export const FILLED = "EXISTS (SELECT 1 FROM training_blocks b WHERE b.lesson_id = l.id)";
/** Marks as finished everyone who has now read all there is, such as after the lesson they hadn't read was deleted. */
export const settle = (guideId: string, say = false) =>
  env.DB.prepare(
    `UPDATE training_given SET finished_at = ?1 WHERE guide_id = ?2 AND finished_at IS NULL AND EXISTS (SELECT 1 FROM training_lessons l WHERE l.guide_id = ?2 AND ${FILLED})
     AND NOT EXISTS (SELECT 1 FROM training_lessons l WHERE l.guide_id = ?2 AND ${FILLED} AND NOT EXISTS (SELECT 1 FROM training_done d WHERE d.given_id = training_given.id AND d.lesson_id = l.id))${say ? " RETURNING id" : ""}`,
  ).bind(Date.now(), guideId);

export async function addLesson(member: Member, guideId: string, input: Input) {
  await getGuide(member.org.id, guideId);
  const id = newId();
  const [made] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO training_lessons (id, org_id, guide_id, title, position, changed_at) SELECT ?1, ?2, ?3, ?4, (SELECT coalesce(max(position), -1) + 1 FROM training_lessons WHERE guide_id = ?3), ?5 WHERE (SELECT count(*) FROM training_lessons WHERE guide_id = ?3) < ${MOST.lessons} RETURNING id`)
      .bind(id, member.org.id, guideId, text(input.title, "The title", 120), Date.now()),
    guideChanged(guideId),
  ]);
  if (!made.results.length) throw new Refuse(409, `A guide can have up to ${MOST.lessons} lessons.`);
  return id;
}
export async function renameLesson(member: Member, id: string, input: Input) {
  const lesson = await getLesson(member.org.id, id);
  await env.DB.batch([env.DB.prepare("UPDATE training_lessons SET title = ? WHERE id = ? AND org_id = ?").bind(text(input.title, "The title", 120), id, member.org.id), guideChanged(lesson.guide_id)]);
}
export async function deleteLesson(member: Member, id: string) {
  const lesson = await getLesson(member.org.id, id);
  // A published guide with nothing in it would be an empty page for a model.
  const [gone] = await env.DB.batch([
    env.DB.prepare(`DELETE FROM training_lessons WHERE id = ?1 AND org_id = ?2 AND (?3 <> 'published' OR EXISTS (SELECT 1 FROM training_lessons l WHERE l.guide_id = ?4 AND l.id <> ?1 AND ${FILLED})) RETURNING id`).bind(id, member.org.id, lesson.state, lesson.guide_id),
    settle(lesson.guide_id),
    guideChanged(lesson.guide_id),
  ]);
  if (!gone.results.length) throw new Refuse(409, "It’s the only lesson with anything in it. Take the guide back to draft first.");
  await logged(member, `deleted the lesson “${lesson.title}” from`, lesson.guide, lesson.guide_id).run();
}

const orders = { training_lessons: "guide_id", training_blocks: "lesson_id", training_questions: "lesson_id" } as const;
/** Saves a new order. It has to name everything that's there, so an order made on an old page can't lose something. */
export async function reorder(orgId: string, table: keyof typeof orders, parentId: string, input: Input) {
  const ids = items(input.ids, "things in order", 100).map(String);
  const { results } = await env.DB.prepare(`SELECT id FROM ${table} WHERE ${orders[table]} = ? AND org_id = ?`).bind(parentId, orgId).all<{ id: string }>();
  const sent = new Set(ids);
  if (sent.size !== ids.length || results.length !== ids.length || results.some(({ id }) => !sent.has(id))) throw new Refuse(409, "This has changed since you opened the page. Reload it and try again.");
  await env.DB.prepare(`UPDATE ${table} SET position = (SELECT key FROM json_each(?1) WHERE value = ${table}.id) WHERE ${orders[table]} = ?2 AND org_id = ?3`).bind(JSON.stringify(ids), parentId, orgId).run();
}
