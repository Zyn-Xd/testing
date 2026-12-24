import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, items, text, whole } from "../input";
import type { AccountVisit } from "../me/visit";
import { notify } from "../team/notify";
import { lessonContent } from "./content";
import { REACH } from "./given";
import { FILLED, settle } from "./guides";
import { pictureOf } from "./lessons";
import { asAsked, itemsOf, mark, MOST, type Reach } from "./rules";

/* A model reading the guides they were given. Everything goes through a row of training_given for them, and a guide that's published now. */

export type OwnGuide = Reach & { given_id: string; guide_id: string; title: string; summary: string };
const MINE = "FROM training_given x JOIN training_guides g ON g.id = x.guide_id AND g.state = 'published' WHERE x.org_id = ?1 AND x.model_id = ?2";

export const ownGuides = async ({ org_id, model_id }: AccountVisit) =>
  (await env.DB.prepare(`SELECT x.id AS given_id, g.id AS guide_id, g.title, g.summary, ${REACH} ${MINE} ORDER BY x.finished_at IS NOT NULL, x.finish_by IS NULL, x.finish_by, x.given_at, g.title LIMIT 200`).bind(org_id, model_id).all<OwnGuide>()).results;

export type OwnLesson = { id: string; title: string; questions: number; done_at: number | null; best: number | null; best_of: number | null; changed: 0 | 1 };
export async function ownGuide({ org_id, model_id }: AccountVisit, id: string) {
  const [guides, lessons] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(`SELECT x.id AS given_id, g.id AS guide_id, g.title, g.summary, ${REACH} ${MINE} AND g.id = ?3`).bind(org_id, model_id, id),
    env.DB.prepare(
      `SELECT l.id, l.title, (SELECT count(*) FROM training_questions q WHERE q.lesson_id = l.id) AS questions, d.done_at, d.best, d.best_of, coalesce(d.done_at < l.changed_at, 0) AS changed
       FROM training_given x JOIN training_lessons l ON l.guide_id = x.guide_id LEFT JOIN training_done d ON d.given_id = x.id AND d.lesson_id = l.id WHERE x.org_id = ? AND x.model_id = ? AND x.guide_id = ? AND ${FILLED} ORDER BY l.position, l.rowid`,
    ).bind(org_id, model_id, id),
  ]);
  const guide = guides.results[0] as OwnGuide | undefined;
  if (!guide) throw new Refuse(404, "That guide isn’t here any more.");
  return { guide, lessons: lessons.results as OwnLesson[] };
}
/** The lesson to read next: the first they haven't, or else the first that changed. */
export const nextLesson = (lessons: OwnLesson[]) => lessons.find((lesson) => lesson.done_at === null) ?? lessons.find((lesson) => lesson.changed === 1) ?? null;

type Here = { given_id: string; guide_id: string; guide: string; title: string; changed_at: number; finished_at: number | null };
async function hereOf({ org_id, model_id }: AccountVisit, lessonId: string) {
  const here = await env.DB.prepare(`SELECT x.id AS given_id, g.id AS guide_id, g.title AS guide, l.title, l.changed_at, x.finished_at FROM training_lessons l JOIN training_guides g ON g.id = l.guide_id AND g.state = 'published' JOIN training_given x ON x.guide_id = g.id AND x.model_id = ?2 WHERE l.id = ?3 AND l.org_id = ?1 AND ${FILLED}`)
    .bind(org_id, model_id, lessonId).first<Here>();
  if (!here) throw new Refuse(404, "That lesson isn’t here any more.");
  return here;
}
/** One lesson as it's shown: its questions without which answers are right, and the ticks in its checklists. */
export async function ownLesson(visit: AccountVisit, id: string) {
  const here = await hereOf(visit, id);
  const [{ blocks, questions }, { lessons }, ticks] = await Promise.all([
    lessonContent(visit.org_id, id),
    ownGuide(visit, here.guide_id),
    env.DB.prepare("SELECT t.block_id, t.item FROM training_ticks t JOIN training_blocks b ON b.id = t.block_id WHERE t.given_id = ? AND b.lesson_id = ?").bind(here.given_id, id).all<{ block_id: string; item: string }>(),
  ]);
  return { ...here, blocks, questions: questions.map(asAsked), lessons, ticks: ticks.results };
}

/** Refuses when the lesson was changed after the page was opened, so nobody is noted as having read words they never saw. */
function sameLesson(here: Here, input: Input) {
  if (whole(input.changed_at, "The version", 0, Number.MAX_SAFE_INTEGER) !== here.changed_at) throw new Refuse(409, "Your agency changed this lesson while you were reading. Reload the page to see the new version.");
}
async function noteRead(visit: AccountVisit, here: Here, lessonId: string, result: { right: number; of: number } | null) {
  const { org_id, user, name, model_id } = visit;
  const [, settled] = await env.DB.batch<{ id: string }>([
    // A better result replaces the last one. Fractions are compared by multiplying, because the number of questions can change.
    env.DB.prepare(
      `INSERT INTO training_done (given_id, lesson_id, org_id, user_id, who, done_at, best, best_of, tries) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
       ON CONFLICT (given_id, lesson_id) DO UPDATE SET user_id = excluded.user_id, who = excluded.who, done_at = excluded.done_at, tries = tries + excluded.tries,
         best_of = CASE WHEN best IS NULL OR excluded.best * best_of >= best * excluded.best_of THEN coalesce(excluded.best_of, best_of) ELSE best_of END,
         best = CASE WHEN best IS NULL OR excluded.best * best_of >= best * excluded.best_of THEN coalesce(excluded.best, best) ELSE best END`,
    ).bind(here.given_id, lessonId, org_id, user.id, user.name, Date.now(), result?.right ?? null, result?.of ?? null, result ? 1 : 0),
    settle(here.guide_id, true),
  ]);
  const finished = settled.results.some(({ id }) => id === here.given_id);
  if (finished) await notify(org_id, { to: "write", text: `${name} finished the guide: ${here.guide}`, path: `training/models/${model_id}`, kind: "training" }).run();
  return finished;
}
export async function readLesson(visit: AccountVisit, id: string, input: Input) {
  const here = await hereOf(visit, id);
  sameLesson(here, input);
  if (await env.DB.prepare("SELECT 1 AS found FROM training_questions WHERE lesson_id = ? LIMIT 1").bind(id).first()) throw new Refuse(409, "Answer the questions at the end to finish this lesson.");
  return { finished: await noteRead(visit, here, id, null) };
}

/** Marks a try against the answers kept here, for the model or for someone at the agency looking at the preview. */
export async function markTry(orgId: string, lessonId: string, input: Input) {
  const ticked = items(input.ticked, "answers", MOST.questions * MOST.answers).map((id) => text(id, "An answer", 100));
  const { questions } = await lessonContent(orgId, lessonId);
  if (!questions.length) throw new Refuse(409, "This lesson has no questions.");
  const open = questions.findIndex(({ answers }) => !answers.some(({ id }) => ticked.includes(id)));
  if (open >= 0) throw new Refuse(400, `Question ${open + 1} has no answer yet.`);
  return mark(questions, ticked);
}
export async function answerLesson(visit: AccountVisit, id: string, input: Input) {
  const here = await hereOf(visit, id);
  sameLesson(here, input);
  const result = await markTry(visit.org_id, id, input);
  return { ...result, finished: await noteRead(visit, here, id, result) };
}

async function ownBlock(visit: AccountVisit, id: string) {
  const block = await env.DB.prepare("SELECT lesson_id, kind, body FROM training_blocks WHERE id = ? AND org_id = ?").bind(id, visit.org_id).first<{ lesson_id: string; kind: string; body: string }>();
  if (!block) throw new Refuse(404, "That isn’t here any more.");
  return { ...block, here: await hereOf(visit, block.lesson_id) };
}
export async function ownPicture(visit: AccountVisit, id: string) {
  await ownBlock(visit, id);
  return pictureOf(visit.org_id, id);
}
/** Ticks something off in a checklist, or takes the tick away. */
export async function tickItem(visit: AccountVisit, id: string, input: Input) {
  const { kind, body, here } = await ownBlock(visit, id);
  const item = text(input.item, "The item", 300);
  if (kind !== "checklist" || !itemsOf(body).includes(item)) throw new Refuse(409, "That list has changed. Reload the page.");
  await (input.on === true
    ? env.DB.prepare("INSERT INTO training_ticks (given_id, block_id, org_id, item) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").bind(here.given_id, id, visit.org_id, item)
    : env.DB.prepare("DELETE FROM training_ticks WHERE given_id = ? AND block_id = ? AND item = ?").bind(here.given_id, id, item)
  ).run();
}
