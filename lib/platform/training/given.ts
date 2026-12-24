import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { shortDay, todayIn } from "../bookings/days";
import { writeCsv } from "../clients/csv";
import { day, type Input, items, text } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";
import { FILLED, getGuide, tellGiven } from "./guides";
import { type Reach, reachNames, reachOf, type State } from "./rules";

/* Giving guides to models, and seeing how far they are. */

const MOST_AT_ONCE = 500;
export const GIVEN_A_PAGE = 50;
const HOURS_20 = 20 * 3_600_000;

/** For a row of training_given called x: how many lessons there are to read, how many they've read, and how many changed since. */
const READ = `FROM training_done d JOIN training_lessons l ON l.id = d.lesson_id WHERE d.given_id = x.id AND ${FILLED}`;
export const REACH = `x.finish_by, x.finished_at, (SELECT count(*) FROM training_lessons l WHERE l.guide_id = x.guide_id AND ${FILLED}) AS lessons, (SELECT count(*) ${READ}) AS read, (SELECT count(*) ${READ} AND d.done_at < l.changed_at) AS changed`;
const RESULT = `(SELECT sum(d.best) ${READ}) AS best, (SELECT sum(d.best_of) ${READ}) AS best_of`;

export type Group = { value: string; name: string };
/** Who a guide can be given to at once: everyone, a tag, or a board of the website. */
export async function giveGroups(orgId: string): Promise<Group[]> {
  const here = "JOIN models m ON m.id = s.model_id AND m.org_id = s.org_id AND m.status <> 'archived' WHERE s.org_id = ?";
  const [tags, boards] = await env.DB.batch<{ name: string; n: number }>([
    env.DB.prepare(`SELECT s.label AS name, count(*) AS n FROM model_labels s ${here} AND s.kind = 'tag' GROUP BY s.label ORDER BY s.label LIMIT 300`).bind(orgId),
    env.DB.prepare(`SELECT s.board AS name, count(*) AS n FROM site_models s ${here} AND s.board <> '' GROUP BY s.board ORDER BY s.board LIMIT 100`).bind(orgId),
  ]);
  return [
    { value: "all", name: "Every model" },
    ...tags.results.map(({ name, n }) => ({ value: `tag:${name}`, name: `Tag: ${name} (${n})` })),
    ...boards.results.map(({ name, n }) => ({ value: `board:${name}`, name: `Website board: ${name} (${n})` })),
  ];
}
/** Models who could still be given it. */
export const without = async (orgId: string, guideId: string) =>
  (await env.DB.prepare("SELECT m.id, m.name FROM models m WHERE m.org_id = ? AND m.status <> 'archived' AND NOT EXISTS (SELECT 1 FROM training_given x WHERE x.guide_id = ? AND x.model_id = m.id) ORDER BY m.name, m.id LIMIT 2000").bind(orgId, guideId).all<{ id: string; name: string }>()).results;

function readFinish(member: Member, value: unknown) {
  const finish = day(value, "The day to finish by", false);
  if (finish && finish < todayIn(member.org.timezone)) throw new Refuse(400, "The day to finish by has passed.");
  return finish;
}

/** Gives a guide to the models ticked and to a group, if one is chosen. Those who have it keep it as it is. */
export async function giveGuide(member: Member, guideId: string, input: Input) {
  const { org } = member;
  const guide = await getGuide(org.id, guideId);
  if (guide.state !== "published") throw new Refuse(409, "Publish it first, so they can read it.");
  const finish = readFinish(member, input.finish_by);
  const models = [...new Set(items(input.models ?? [], "models at once", MOST_AT_ONCE).map((id) => text(id, "A model", 100)))];
  const group = text(input.group, "The group", 120, false);
  if (!models.length && !group) throw new Refuse(400, "Choose who it’s for.");
  const cut = group.indexOf(":");
  const [kind, name] = cut < 0 ? [group, ""] : [group.slice(0, cut), group.slice(cut + 1)];
  const wanted = { all: "1", tag: "EXISTS (SELECT 1 FROM model_labels s WHERE s.model_id = m.id AND s.org_id = m.org_id AND s.kind = 'tag' AND s.label = ?6)", board: "EXISTS (SELECT 1 FROM site_models s WHERE s.model_id = m.id AND s.org_id = m.org_id AND s.board = ?6)", "": "0" }[kind];
  if (!wanted) throw new Refuse(400, "That group isn’t one of the choices.");
  const list = JSON.stringify(models);
  const known = await env.DB.prepare(`SELECT coalesce(sum(m.id IN (SELECT value FROM json_each(?2))), 0) AS ticked, count(*) AS n FROM models m WHERE m.org_id = ?1 AND m.status <> 'archived' AND (m.id IN (SELECT value FROM json_each(?2)) OR ${wanted.replace("?6", "?3")}) AND ?3 = ?3`).bind(org.id, list, name).first<{ ticked: number; n: number }>();
  if (known?.ticked !== models.length) throw new Refuse(404, "One of those models isn’t here any more. Reload the page.");
  if (!known.n) throw new Refuse(409, "There’s nobody in that group.");
  const now = Date.now();
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO training_given (id, org_id, guide_id, model_id, finish_by, given_at)
       SELECT lower(hex(randomblob(16))), ?1, g.id, m.id, ?3, ?4 FROM models m JOIN training_guides g ON g.id = ?2 AND g.org_id = ?1 AND g.state = 'published'
       WHERE m.org_id = ?1 AND m.status <> 'archived' AND (m.id IN (SELECT value FROM json_each(?5)) OR ${wanted}) AND ?6 = ?6
       ON CONFLICT (guide_id, model_id) DO NOTHING RETURNING id`,
    ).bind(org.id, guideId, finish, now, list, name),
    ...tellGiven(org.id, guideId, now),
  ]);
  const given = made.results.length;
  if (given) await logged(member, `gave a guide to ${given} ${given === 1 ? "model" : "models"}`, guide.title, guideId).run();
  return { given, had: known.n - given };
}

type Given = { id: string; guide_id: string; model_id: string; finish_by: string | null; finished_at: number | null; model: string; guide: string; state: State };
async function getGiven(orgId: string, id: string) {
  const given = await env.DB.prepare("SELECT x.id, x.guide_id, x.model_id, x.finish_by, x.finished_at, m.name AS model, g.title AS guide, g.state FROM training_given x JOIN models m ON m.id = x.model_id JOIN training_guides g ON g.id = x.guide_id WHERE x.id = ? AND x.org_id = ?").bind(id, orgId).first<Given>();
  if (!given) throw new Refuse(404, "They don’t have that guide any more.");
  return given;
}
const tellOne = (given: Given, orgId: string, words: string) => [
  env.DB.prepare("DELETE FROM model_news WHERE org_id = ? AND model_id = ? AND about = ?").bind(orgId, given.model_id, given.guide_id),
  env.DB.prepare("INSERT INTO model_news (id, org_id, model_id, about, text, path, created_at) SELECT lower(hex(randomblob(16))), ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM model_accounts WHERE model_id = ?2)")
    .bind(orgId, given.model_id, given.guide_id, words.slice(0, 300), `training/guides/${given.guide_id}`, Date.now()),
];
/** Changes the day to finish by, and tells the model. */
export async function changeGiven(member: Member, id: string, input: Input) {
  const given = await getGiven(member.org.id, id);
  const finish = readFinish(member, input.finish_by);
  if (finish === given.finish_by) return;
  await env.DB.batch([
    env.DB.prepare("UPDATE training_given SET finish_by = ?, reminded_at = NULL WHERE id = ? AND org_id = ?").bind(finish, id, member.org.id),
    ...(given.state === "published" && given.finished_at === null ? tellOne(given, member.org.id, finish ? `Read by ${shortDay(finish)}: ${given.guide}` : `There’s no day to finish any more: ${given.guide}`) : []),
  ]);
}
/** Takes a guide away from someone, with what they've read of it. */
export async function takeGiven(member: Member, id: string) {
  const given = await getGiven(member.org.id, id);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM training_given WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    env.DB.prepare("DELETE FROM model_news WHERE org_id = ? AND model_id = ? AND about = ?").bind(member.org.id, given.model_id, given.guide_id),
    logged(member, `took back the guide “${given.guide}” from`, given.model, given.model_id),
  ]);
}
/** A short line in their account, at most once a day. */
export async function remind(member: Member, id: string) {
  const { org } = member;
  const given = await getGiven(org.id, id);
  if (given.finished_at !== null) throw new Refuse(409, "They’ve finished it.");
  if (given.state !== "published") throw new Refuse(409, "They can’t see this guide now. Publish it first.");
  if (!(await env.DB.prepare("SELECT 1 AS found FROM model_accounts WHERE model_id = ? AND org_id = ? LIMIT 1").bind(given.model_id, org.id).first())) throw new Refuse(409, `${given.model} has no account, so there’s nowhere to remind them. Invite them from their page.`);
  const now = Date.now();
  const done = await env.DB.prepare("UPDATE training_given SET reminded_at = ?1 WHERE id = ?2 AND org_id = ?3 AND coalesce(reminded_at, 0) < ?4 RETURNING id").bind(now, id, org.id, now - HOURS_20).first();
  if (!done) throw new Refuse(409, "You reminded them today already.");
  await env.DB.batch(tellOne(given, org.id, `When you have a moment: ${given.guide}`));
}

export type GivenRow = Reach & { id: string; model_id: string; name: string; given_at: number; reminded_at: number | null; accounts: number; best: number | null; best_of: number | null };
export async function givenRows(orgId: string, guideId: string, page: number) {
  const { results } = await env.DB.prepare(
    `SELECT x.id, x.model_id, m.name, x.given_at, x.reminded_at, (SELECT count(*) FROM model_accounts a WHERE a.model_id = m.id) AS accounts, ${REACH}, ${RESULT}
     FROM training_given x JOIN models m ON m.id = x.model_id WHERE x.org_id = ? AND x.guide_id = ? AND m.status <> 'archived' ORDER BY x.finished_at IS NOT NULL, x.finish_by IS NULL, x.finish_by, m.name, x.id LIMIT ? OFFSET ?`,
  ).bind(orgId, guideId, GIVEN_A_PAGE + 1, (page - 1) * GIVEN_A_PAGE).all<GivenRow>();
  return { rows: results.slice(0, GIVEN_A_PAGE), more: results.length > GIVEN_A_PAGE };
}

export type ModelRow = { id: string; name: string; given: number; finished: number; late: number };
/** Every model who hasn't left, with how many guides they have and how many they've finished. */
export async function modelRows(orgId: string, today: string, search: string, page: number) {
  const seen = "FROM training_given x JOIN training_guides g ON g.id = x.guide_id AND g.state = 'published' WHERE x.model_id = m.id";
  const { results } = await env.DB.prepare(
    `SELECT m.id, m.name, (SELECT count(*) ${seen}) AS given, (SELECT count(*) ${seen} AND x.finished_at IS NOT NULL) AS finished, (SELECT count(*) ${seen} AND x.finished_at IS NULL AND x.finish_by < ?2) AS late
     FROM models m WHERE m.org_id = ?1 AND m.status <> 'archived' AND (?3 = '' OR instr(lower(m.name), lower(?3)) > 0) ORDER BY m.name, m.id LIMIT ?4 OFFSET ?5`,
  ).bind(orgId, today, search, GIVEN_A_PAGE + 1, (page - 1) * GIVEN_A_PAGE).all<ModelRow>();
  return { rows: results.slice(0, GIVEN_A_PAGE), more: results.length > GIVEN_A_PAGE };
}

export type ReadLesson = { id: string; title: string; who: string | null; done_at: number | null; best: number | null; best_of: number | null; tries: number | null; changed: 0 | 1 };
export type ModelGuide = Reach & { id: string; guide_id: string; title: string; state: State; read_lessons: ReadLesson[] };
/** One model's guides, with who read which lesson and when. */
export async function guidesOfModel(orgId: string, modelId: string): Promise<ModelGuide[]> {
  const [guides, lessons] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(`SELECT x.id, x.guide_id, g.title, g.state, ${REACH} FROM training_given x JOIN training_guides g ON g.id = x.guide_id WHERE x.org_id = ? AND x.model_id = ? ORDER BY x.finished_at IS NOT NULL, x.finish_by IS NULL, x.finish_by, g.title, x.id`).bind(orgId, modelId),
    env.DB.prepare(
      `SELECT x.id AS given_id, l.id, l.title, d.who, d.done_at, d.best, d.best_of, d.tries, coalesce(d.done_at < l.changed_at, 0) AS changed
       FROM training_given x JOIN training_lessons l ON l.guide_id = x.guide_id LEFT JOIN training_done d ON d.given_id = x.id AND d.lesson_id = l.id WHERE x.org_id = ? AND x.model_id = ? AND ${FILLED} ORDER BY l.position, l.rowid`,
    ).bind(orgId, modelId),
  ]);
  return (guides.results as Omit<ModelGuide, "read_lessons">[]).map((guide) => ({ ...guide, read_lessons: (lessons.results as (ReadLesson & { given_id: string })[]).filter((lesson) => lesson.given_id === guide.id) }));
}

/** Everyone's progress as a spreadsheet, for one guide or all of them. */
export async function progressCsv(member: Member, guideId: string | null) {
  const { org } = member;
  if (guideId) await getGuide(org.id, guideId);
  const today = todayIn(org.timezone);
  const { results } = await env.DB.prepare(
    `SELECT m.name, g.title, x.given_at, ${REACH}, ${RESULT} FROM training_given x JOIN models m ON m.id = x.model_id JOIN training_guides g ON g.id = x.guide_id
     WHERE x.org_id = ?1 AND (?2 IS NULL OR x.guide_id = ?2) AND m.status <> 'archived' ORDER BY g.title, g.id, m.name, x.id LIMIT 20000`,
  ).bind(org.id, guideId).all<Reach & { name: string; title: string; given_at: number; best: number | null; best_of: number | null }>();
  const dayOf = (at: number | null) => (at === null ? "" : todayIn(org.timezone, new Date(at)));
  return writeCsv([
    ["Model", "Guide", "Given on", "Finish by", "Progress", "Lessons read", "Lessons", "Questions right", "Questions", "Finished on"],
    ...results.map((row) => [row.name, row.title, dayOf(row.given_at), row.finish_by ?? "", reachNames[reachOf(row, today)], row.read, row.lessons, row.best ?? "", row.best_of ?? "", dayOf(row.finished_at)]),
  ]);
}

