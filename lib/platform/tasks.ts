import { env } from "../server/env";
import { Refuse } from "../server/http";
import { day, type Input, text } from "./input";
import { newId } from "./secrets";
import { notify } from "./team/notify";
import type { Member } from "./types";

const MOST_OPEN = 300;
const DONE_SHOWN = 10;
const KEEP_DONE = 90 * 24 * 3_600_000;

export type Task = { id: string; title: string; due_on: string | null; for_user: string | null; who: string | null; done_at: number | null };
export type TaskList = { open: Task[]; done: Task[]; people: { id: string; name: string }[] };

/** Open tasks with the soonest first, the last few that were done, and who can be given one. */
export async function listTasks({ org }: Member): Promise<TaskList> {
  const tasks = "SELECT t.id, t.title, t.due_on, t.for_user, u.name AS who, t.done_at FROM team_tasks t LEFT JOIN users u ON u.id = t.for_user WHERE t.org_id = ? AND t.done_at IS";
  const [open, done, people] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(`${tasks} NULL ORDER BY t.due_on IS NULL, t.due_on, t.created_at LIMIT ${MOST_OPEN}`).bind(org.id),
    env.DB.prepare(`${tasks} NOT NULL ORDER BY t.done_at DESC LIMIT ${DONE_SHOWN}`).bind(org.id),
    env.DB.prepare("SELECT u.id, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? AND m.role <> 'viewer' ORDER BY u.name, u.id LIMIT 200").bind(org.id),
  ]);
  return { open: open.results as Task[], done: done.results as Task[], people: people.results as TaskList["people"] };
}

async function readTask(member: Member, input: Input) {
  const task = { title: text(input.title, "The task", 200), due_on: day(input.due_on, "The day it’s due", false), for_user: text(input.for_user, "The person", 100, false) || null };
  if (task.for_user && !(await env.DB.prepare("SELECT 1 AS found FROM members WHERE org_id = ? AND user_id = ? AND role <> 'viewer'").bind(member.org.id, task.for_user).first())) throw new Refuse(404, "That person can’t be given tasks here.");
  return task;
}
const tell = (member: Member, title: string, person: string) => notify(member.org.id, { to: [person], except: member.user.id, text: `${member.user.name} gave you a task: ${title}`, path: "todo" });

export async function addTask(member: Member, input: Input) {
  const { title, due_on, for_user } = await readTask(member, input);
  const id = newId();
  const now = Date.now();
  const [made] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO team_tasks (id, org_id, title, due_on, for_user, by_user, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT count(*) FROM team_tasks WHERE org_id = ?2 AND done_at IS NULL) < ${MOST_OPEN} RETURNING id`).bind(id, member.org.id, title, due_on, for_user, member.user.id, now),
    env.DB.prepare("DELETE FROM team_tasks WHERE org_id = ? AND done_at < ?").bind(member.org.id, now - KEEP_DONE),
  ]);
  if (!made.results.length) throw new Refuse(409, `There can be up to ${MOST_OPEN} open tasks. Finish some first.`);
  if (for_user) await tell(member, title, for_user).run();
  return id;
}

async function findTask(member: Member, id: string) {
  const task = await env.DB.prepare("SELECT for_user FROM team_tasks WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ for_user: string | null }>();
  if (!task) throw new Refuse(404, "That task doesn’t exist.");
  return task;
}
/** With only `done`, ticks it off or puts it back. Otherwise saves the whole task. */
export async function changeTask(member: Member, id: string, input: Input) {
  const before = await findTask(member, id);
  if (typeof input.done === "boolean") {
    await env.DB.prepare("UPDATE team_tasks SET done_at = ? WHERE id = ? AND org_id = ?").bind(input.done ? Date.now() : null, id, member.org.id).run();
    return;
  }
  const { title, due_on, for_user } = await readTask(member, input);
  await env.DB.batch([
    env.DB.prepare("UPDATE team_tasks SET title = ?, due_on = ?, for_user = ? WHERE id = ? AND org_id = ?").bind(title, due_on, for_user, id, member.org.id),
    ...(for_user && for_user !== before.for_user ? [tell(member, title, for_user)] : []),
  ]);
}
export async function removeTask(member: Member, id: string) {
  await findTask(member, id);
  await env.DB.prepare("DELETE FROM team_tasks WHERE id = ? AND org_id = ?").bind(id, member.org.id).run();
}
