import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { type Answer, type Block, type Guide, type Kind, MOST, type Question } from "./rules";

/* Reading what's in a guide, and writing a whole one at once: a starter, or a copy. */

export type NewAnswer = { body: string; right?: boolean; why?: string };
export type NewQuestion = { ask: string; several?: boolean; why?: string; answers: NewAnswer[] };
/** `from` is the block whose picture is copied. */
export type NewBlock = { kind: Kind; body: string; url?: string; from?: string };
export type NewGuide = { title: string; summary: string; lessons: { title: string; blocks: NewBlock[]; questions: NewQuestion[] }[] };

type In<T> = T & { lesson_id: string };
type AnswerRow = Answer & { question_id: string };
const joined = (questions: In<Omit<Question, "answers">>[], answers: AnswerRow[]) =>
  questions.map(({ lesson_id, ...question }) => ({ lesson_id, ...question, answers: answers.filter((a) => a.question_id === question.id).map(({ question_id: _, ...answer }) => answer) }));

const QUESTIONS = "SELECT q.id, q.lesson_id, q.ask, q.several, q.why FROM training_questions q";
const ANSWERS = "SELECT a.id, a.question_id, a.body, a.is_right, a.why FROM training_answers a JOIN training_questions q ON q.id = a.question_id";

/** One lesson's blocks and questions. The answers say which are right, so only send them on through `asAsked` or to the agency. */
export async function lessonContent(orgId: string, lessonId: string) {
  const [blocks, questions, answers] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare("SELECT id, kind, body, url FROM training_blocks WHERE lesson_id = ? AND org_id = ? ORDER BY position, rowid").bind(lessonId, orgId),
    env.DB.prepare(`${QUESTIONS} WHERE q.lesson_id = ? AND q.org_id = ? ORDER BY q.position, q.rowid`).bind(lessonId, orgId),
    env.DB.prepare(`${ANSWERS} WHERE q.lesson_id = ? AND q.org_id = ? ORDER BY a.position, a.rowid`).bind(lessonId, orgId),
  ]);
  return { blocks: blocks.results as Block[], questions: joined(questions.results as In<Question>[], answers.results as AnswerRow[]).map(({ lesson_id: _, ...question }): Question => question) };
}

/** Everything in a guide, ready to be written again as a new one. */
export async function copyOf(orgId: string, guide: Guide): Promise<NewGuide> {
  const inside = "JOIN training_lessons l ON l.id =";
  const [lessons, blocks, questions, answers] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare("SELECT id, title FROM training_lessons WHERE guide_id = ? AND org_id = ? ORDER BY position, rowid").bind(guide.id, orgId),
    env.DB.prepare(`SELECT b.id, b.lesson_id, b.kind, b.body, b.url FROM training_blocks b ${inside} b.lesson_id WHERE l.guide_id = ? AND l.org_id = ? ORDER BY b.position, b.rowid`).bind(guide.id, orgId),
    env.DB.prepare(`${QUESTIONS} ${inside} q.lesson_id WHERE l.guide_id = ? AND l.org_id = ? ORDER BY q.position, q.rowid`).bind(guide.id, orgId),
    env.DB.prepare(`${ANSWERS} ${inside} q.lesson_id WHERE l.guide_id = ? AND l.org_id = ? ORDER BY a.position, a.rowid`).bind(guide.id, orgId),
  ]);
  const asked = joined(questions.results as In<Question>[], answers.results as AnswerRow[]);
  return {
    title: `${guide.title.slice(0, 113)} (copy)`,
    summary: guide.summary,
    lessons: (lessons.results as { id: string; title: string }[]).map(({ id, title }) => ({
      title,
      blocks: (blocks.results as In<Block>[]).filter((b) => b.lesson_id === id).map(({ kind, body, url, id: from }) => ({ kind, body, url, from })),
      questions: asked.filter((q) => q.lesson_id === id).map(({ ask, several, why, answers: found }) => ({ ask, several: several === 1, why, answers: found.map((a) => ({ body: a.body, right: a.is_right === 1, why: a.why })) })),
    })),
  };
}

/** Writes a new draft, all or nothing. */
export async function insertGuide(member: Member, guide: NewGuide, did: string) {
  const { org } = member;
  const id = newId();
  const now = Date.now();
  const counts = await env.DB.prepare("SELECT (SELECT count(*) FROM training_guides WHERE org_id = ?1) AS guides, (SELECT count(*) FROM training_blocks WHERE org_id = ?1 AND kind = 'picture') AS pictures").bind(org.id).first<{ guides: number; pictures: number }>();
  if ((counts?.guides ?? 0) >= MOST.guides) throw new Refuse(409, `A workspace can have up to ${MOST.guides} guides. Delete one you don’t need first.`);
  const pictures = guide.lessons.flatMap((lesson) => lesson.blocks).filter((block) => block.kind === "picture").length;
  if (pictures && (counts?.pictures ?? 0) + pictures > MOST.pictures) throw new Refuse(409, `Guides can have up to ${MOST.pictures} pictures between them. Take some out first.`);
  const write: Statement[] = [env.DB.prepare("INSERT INTO training_guides (id, org_id, title, summary, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)").bind(id, org.id, guide.title, guide.summary, now)];
  // One list for each lesson, so a long guide takes a few statements and none gets too big.
  guide.lessons.forEach(({ title, blocks, questions }, place) => {
    const lesson = newId();
    const newBlocks = blocks.map((block) => ({ id: newId(), url: "", from: null, ...block }));
    const newQuestions = questions.map((question) => ({ id: newId(), ...question }));
    write.push(env.DB.prepare("INSERT INTO training_lessons (id, org_id, guide_id, title, position, changed_at) VALUES (?, ?, ?, ?, ?, ?)").bind(lesson, org.id, id, title, place, now));
    if (newBlocks.length) write.push(
      env.DB.prepare("INSERT INTO training_blocks (id, org_id, lesson_id, kind, body, url, position) SELECT value->>'id', ?1, ?2, value->>'kind', value->>'body', value->>'url', key FROM json_each(?3)").bind(org.id, lesson, JSON.stringify(newBlocks)),
      env.DB.prepare("INSERT INTO training_picture_files (block_id, org_id, type, body) SELECT j.value->>'id', f.org_id, f.type, f.body FROM json_each(?1) j JOIN training_picture_files f ON f.block_id = j.value->>'from' AND f.org_id = ?2").bind(JSON.stringify(newBlocks.filter((b) => b.kind === "picture").map((b) => ({ id: b.id, from: b.from }))), org.id),
    );
    if (newQuestions.length) write.push(
      env.DB.prepare("INSERT INTO training_questions (id, org_id, lesson_id, ask, several, why, position) SELECT value->>'id', ?1, ?2, value->>'ask', value->>'several', value->>'why', key FROM json_each(?3)")
        .bind(org.id, lesson, JSON.stringify(newQuestions.map(({ id: q, ask, several, why = "" }) => ({ id: q, ask, several: several ? 1 : 0, why })))),
      env.DB.prepare("INSERT INTO training_answers (id, org_id, question_id, body, is_right, why, position) SELECT value->>'id', ?1, value->>'question', value->>'body', value->>'right', value->>'why', key FROM json_each(?2)")
        .bind(org.id, JSON.stringify(newQuestions.flatMap(({ id: question, answers }) => answers.map(({ body, right, why = "" }) => ({ id: newId(), question, body, right: right ? 1 : 0, why }))))),
    );
  });
  await env.DB.batch([...write, logged(member, did, guide.title, id)]);
  return id;
}
