import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, items, object, oneOf, text } from "../input";
import type { PhotoFile } from "../models/photos";
import { newId } from "../secrets";
import type { Member } from "../types";
import { getLesson, lessonChanged } from "./guides";
import { itemsOf, type Kind, kinds, MOST, webAddress } from "./rules";

/* The blocks and questions of a lesson, changed one at a time. */

function readBlock(kind: Kind, input: Input): { body: string; url: string } {
  if (kind === "heading") return { body: text(input.body, "The heading", 150), url: "" };
  if (kind === "picture") return { body: text(input.body, "What the picture shows", 300), url: "" };
  if (kind === "link") {
    const url = webAddress(text(input.url, "The address", 1000));
    if (!url) throw new Refuse(400, "That address doesn’t look right. Copy it from the top of the page, such as https://example.com/page.");
    return { body: text(input.body, "The name of the link", 150), url };
  }
  const body = text(input.body, kind === "tip" ? "The tip" : kind === "words" ? "The words" : "The list", 5000);
  if (kind === "words" || kind === "tip") return { body, url: "" };
  const list = itemsOf(body);
  if (!list.length) throw new Refuse(400, "The list is empty.");
  if (list.length > MOST.items) throw new Refuse(400, `A list can have up to ${MOST.items} items.`);
  if (list.some((item) => item.length > 300)) throw new Refuse(400, "An item is too long. Keep each under 300 characters.");
  return { body: list.join("\n"), url: "" };
}

export async function addBlock(member: Member, lessonId: string, input: Input, picture?: PhotoFile) {
  const { org } = member;
  const lesson = await getLesson(org.id, lessonId);
  const kind = oneOf(input.kind, kinds, "The kind of block");
  if ((kind === "picture") !== Boolean(picture)) throw new Refuse(400, "The picture didn’t arrive.");
  const { body, url } = readBlock(kind, input);
  const id = newId();
  const room = kind === "picture" ? `AND (SELECT count(*) FROM training_blocks WHERE org_id = ?2 AND kind = 'picture') < ${MOST.pictures}` : "";
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO training_blocks (id, org_id, lesson_id, kind, body, url, position) SELECT ?1, ?2, ?3, ?4, ?5, ?6, (SELECT coalesce(max(position), -1) + 1 FROM training_blocks WHERE lesson_id = ?3)
       WHERE (SELECT count(*) FROM training_blocks WHERE lesson_id = ?3) < ${MOST.blocks} ${room} RETURNING id`,
    ).bind(id, org.id, lessonId, kind, body, url),
    ...(picture ? [env.DB.prepare("INSERT INTO training_picture_files (block_id, org_id, type, body) SELECT id, org_id, ?, ? FROM training_blocks WHERE id = ?").bind(picture.type, picture.body, id)] : []),
    ...lessonChanged(lesson),
  ]);
  if (!made.results.length) throw new Refuse(409, kind === "picture" ? `There’s no room: up to ${MOST.blocks} blocks in a lesson, and ${MOST.pictures} pictures in all your guides.` : `A lesson can have up to ${MOST.blocks} blocks. Start another lesson.`);
  return id;
}

async function getBlock(orgId: string, id: string) {
  const block = await env.DB.prepare("SELECT id, kind, lesson_id FROM training_blocks WHERE id = ? AND org_id = ?").bind(id, orgId).first<{ id: string; kind: Kind; lesson_id: string }>();
  if (!block) throw new Refuse(404, "That part doesn’t exist.");
  return { ...block, lesson: await getLesson(orgId, block.lesson_id) };
}
export async function changeBlock(member: Member, id: string, input: Input) {
  const { kind, lesson } = await getBlock(member.org.id, id);
  const { body, url } = readBlock(kind, input);
  await env.DB.batch([env.DB.prepare("UPDATE training_blocks SET body = ?, url = ? WHERE id = ? AND org_id = ?").bind(body, url, id, member.org.id), ...lessonChanged(lesson)]);
}
export async function deleteBlock(member: Member, id: string) {
  const { lesson } = await getBlock(member.org.id, id);
  const [gone] = await env.DB.batch([
    env.DB.prepare("DELETE FROM training_blocks WHERE id = ?1 AND org_id = ?2 AND (?3 <> 'published' OR (SELECT count(*) FROM training_blocks WHERE lesson_id = ?4) > 1) RETURNING id").bind(id, member.org.id, lesson.state, lesson.id),
    ...lessonChanged(lesson),
  ]);
  if (!gone.results.length) throw new Refuse(409, "It’s all there is in this lesson. Add something else first.");
}
/** The picture itself. Whoever calls this has checked that the person may see this lesson. */
export const pictureOf = (orgId: string, blockId: string) => env.DB.prepare("SELECT type, body FROM training_picture_files WHERE block_id = ? AND org_id = ?").bind(blockId, orgId).first<PhotoFile>();

function readQuestion(input: Input) {
  const answers = items(input.answers, "answers", MOST.answers).map(object).map((answer) => ({ body: text(answer.body, "An answer", 300, false), right: answer.right === true ? 1 : 0, why: text(answer.why, "Why", 500, false) })).filter((answer) => answer.body);
  if (answers.length < 2) throw new Refuse(400, "Give at least two answers to choose from.");
  if (new Set(answers.map(({ body }) => body.toLowerCase())).size < answers.length) throw new Refuse(400, "Two answers are the same.");
  const right = answers.filter((answer) => answer.right).length;
  if (!right) throw new Refuse(400, "Mark at least one answer as right.");
  const several = input.several === true ? 1 : 0;
  if (!several && right > 1) throw new Refuse(400, "More than one answer is marked as right. Say that several can be chosen, or keep one.");
  return { ask: text(input.ask, "The question", 400), why: text(input.why, "The explanation", 1000), several, answers };
}
const writeAnswers = (orgId: string, questionId: string, answers: ReturnType<typeof readQuestion>["answers"]) =>
  env.DB.prepare("INSERT INTO training_answers (id, org_id, question_id, body, is_right, why, position) SELECT j.value->>'id', q.org_id, q.id, j.value->>'body', j.value->>'right', j.value->>'why', j.key FROM training_questions q, json_each(?3) j WHERE q.id = ?1 AND q.org_id = ?2")
    .bind(questionId, orgId, JSON.stringify(answers.map((answer) => ({ id: newId(), ...answer }))));

export async function addQuestion(member: Member, lessonId: string, input: Input) {
  const lesson = await getLesson(member.org.id, lessonId);
  const { ask, why, several, answers } = readQuestion(input);
  const id = newId();
  const [made] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO training_questions (id, org_id, lesson_id, ask, several, why, position) SELECT ?1, ?2, ?3, ?4, ?5, ?6, (SELECT coalesce(max(position), -1) + 1 FROM training_questions WHERE lesson_id = ?3) WHERE (SELECT count(*) FROM training_questions WHERE lesson_id = ?3) < ${MOST.questions} RETURNING id`)
      .bind(id, member.org.id, lessonId, ask, several, why),
    writeAnswers(member.org.id, id, answers),
    ...lessonChanged(lesson),
  ]);
  if (!made.results.length) throw new Refuse(409, `A lesson can have up to ${MOST.questions} questions.`);
  return id;
}
async function lessonOfQuestion(orgId: string, id: string) {
  const question = await env.DB.prepare("SELECT lesson_id FROM training_questions WHERE id = ? AND org_id = ?").bind(id, orgId).first<{ lesson_id: string }>();
  if (!question) throw new Refuse(404, "That question doesn’t exist.");
  return getLesson(orgId, question.lesson_id);
}
export async function changeQuestion(member: Member, id: string, input: Input) {
  const lesson = await lessonOfQuestion(member.org.id, id);
  const { ask, why, several, answers } = readQuestion(input);
  await env.DB.batch([
    env.DB.prepare("UPDATE training_questions SET ask = ?, several = ?, why = ? WHERE id = ? AND org_id = ?").bind(ask, several, why, id, member.org.id),
    env.DB.prepare("DELETE FROM training_answers WHERE question_id = ? AND org_id = ?").bind(id, member.org.id),
    writeAnswers(member.org.id, id, answers),
    ...lessonChanged(lesson),
  ]);
}
export async function deleteQuestion(member: Member, id: string) {
  const lesson = await lessonOfQuestion(member.org.id, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM training_questions WHERE id = ? AND org_id = ?").bind(id, member.org.id), ...lessonChanged(lesson)]);
}
