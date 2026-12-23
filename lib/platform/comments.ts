import { env } from "../server/env";
import { Refuse } from "../server/http";
import { type About, aboutRecord, abouts, columnFor } from "./about";
import { type Input, items, oneOf, text } from "./input";
import { can } from "./permissions";
import { newId } from "./secrets";
import { notify } from "./team/notify";
import type { Member } from "./types";

const SHOWN = 50;
const MOST_TOLD = 50;
const NOT_HERE = "That comment doesn’t exist.";

export type Comment = { id: string; body: string; created_at: number; user_id: string | null; who: string | null };
export type Talk = { comments: Comment[]; more: boolean; people: { id: string; name: string }[] };

/** The latest comments, oldest first, and the other people who can be told about a new one. */
export async function talkAbout(member: Member, about: About, id: string): Promise<Talk> {
  const [comments, people] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(`SELECT c.id, c.body, c.created_at, c.user_id, u.name AS who FROM comments c LEFT JOIN users u ON u.id = c.user_id WHERE c.org_id = ? AND c.${columnFor[about]} = ? ORDER BY c.created_at DESC, c.id LIMIT ${SHOWN + 1}`).bind(member.org.id, id),
    env.DB.prepare("SELECT u.id, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? AND m.user_id <> ? ORDER BY u.name, u.id LIMIT 200").bind(member.org.id, member.user.id),
  ]);
  const found = comments.results as Comment[];
  return { comments: found.slice(0, SHOWN).reverse(), more: found.length > SHOWN, people: people.results as Talk["people"] };
}

export async function addComment(member: Member, input: Input) {
  const record = await aboutRecord(member, oneOf(input.about, abouts, "The record"), input.record);
  const body = text(input.body, "Your comment", 2000);
  const tell = items(input.tell ?? [], "people to tell", MOST_TOLD).filter((id) => typeof id === "string");
  const id = newId();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO comments (id, org_id, ${record.column}, user_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`).bind(id, member.org.id, record.id, member.user.id, body, Date.now()),
    ...(tell.length ? [notify(member.org.id, { to: tell, except: member.user.id, text: `${member.user.name} on ${record.name}: ${body}`, path: record.path })] : []),
  ]);
  return id;
}

/** People can take back their own. Managers can take off anyone's. */
export async function removeComment(member: Member, id: string) {
  const comment = await env.DB.prepare("SELECT user_id FROM comments WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ user_id: string | null }>();
  if (!comment) throw new Refuse(404, NOT_HERE);
  if (comment.user_id !== member.user.id && !can(member.role, "manage")) throw new Refuse(403, "You can only delete your own comments.");
  await env.DB.prepare("DELETE FROM comments WHERE id = ? AND org_id = ?").bind(id, member.org.id).run();
}
