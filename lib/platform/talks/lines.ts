import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, text, whole } from "../input";
import { newId } from "../secrets";
import type { User } from "../types";

/* What both sides of a conversation share. The agency's side is in agency.ts, the model's or client's in own.ts. */

export type Side = "agency" | "them";
export type Line = { id: string; side: Side; user_id: string | null; who: string; body: string; created_at: number };
const SHOWN = 200;
const MOST = 2000;
/** How long someone can take back what they wrote. */
export const TAKE_BACK = 3_600_000;

export const readSubject = (value: unknown) => text(value, "The subject", 150);
export const readBody = (value: unknown) => text(value, "Your message", 5000);

/** The latest messages, oldest first. */
export async function linesOf(orgId: string, talkId: string) {
  const { results } = await env.DB.prepare(`SELECT id, side, user_id, who, body, created_at FROM talk_lines WHERE org_id = ? AND talk_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ${SHOWN + 1}`).bind(orgId, talkId).all<Line>();
  return { lines: results.slice(0, SHOWN).reverse(), more: results.length > SHOWN };
}

/** Adds one message. The rules in the database note whose turn it is. */
export const addLine = (orgId: string, talkId: string, side: Side, user: User, body: string, now = Date.now()) =>
  env.DB.prepare(`INSERT INTO talk_lines (id, org_id, talk_id, side, user_id, who, body, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT count(*) FROM talk_lines WHERE talk_id = ?3) < ${MOST} RETURNING id`)
    .bind(newId(), orgId, talkId, side, user.id, user.name, body, now);
export const FULL = "This conversation is full. Start a new one.";

export async function takeBackLine(orgId: string, talkId: string, side: Side, userId: string, id: string) {
  const line = await env.DB.prepare("SELECT created_at FROM talk_lines WHERE id = ? AND talk_id = ? AND org_id = ? AND side = ? AND user_id = ?").bind(id, talkId, orgId, side, userId).first<{ created_at: number }>();
  if (!line) throw new Refuse(404, "Only messages you wrote can be taken back.");
  if (line.created_at < Date.now() - TAKE_BACK) throw new Refuse(409, "You wrote this more than an hour ago, so it stays.");
  await env.DB.prepare("DELETE FROM talk_lines WHERE id = ? AND org_id = ?").bind(id, orgId).run();
}

/** Notes how far someone has read. The browser says which message was the last on screen, so one that came since stays new. */
export async function markRead(orgId: string, talkId: string, userId: string, input: Input) {
  const at = Math.min(whole(input.at, "The time", 0, Number.MAX_SAFE_INTEGER), Date.now());
  await env.DB.prepare("INSERT INTO talk_seen (talk_id, user_id, org_id, seen_at) VALUES (?, ?, ?, ?) ON CONFLICT (talk_id, user_id) DO UPDATE SET seen_at = max(seen_at, excluded.seen_at)").bind(talkId, userId, orgId, at).run();
}
