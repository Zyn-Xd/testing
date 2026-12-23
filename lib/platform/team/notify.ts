import { env } from "../../server/env";
import { can, type Permission, roleNames } from "../permissions";
import type { Member, Role } from "../types";
import { type Input, items } from "../input";
import { kindNames, type NoticeKind } from "./notice-kinds";

export const NOTICES_A_PAGE = 30;
const KEEP = 90 * 24 * 3_600_000;

type Notice = {
  /** People's ids, or a permission to reach everyone who has it. Use "money" for anything that mentions a fee. */
  to: string[] | Permission;
  /** Usually the person who made the change. */
  except?: string;
  text: string;
  /** The page inside the workspace, such as "bookings/123". */
  path: string;
  announcementId?: string;
  /** Set when people can turn this kind off. */
  kind?: NoticeKind;
};

/** Tells people about something. Add it to the same batch as the change. Ids of people who aren't in the workspace are ignored. */
export function notify(orgId: string, { to, except, text, path, announcementId, kind }: Notice) {
  const people = Array.isArray(to) ? to : [];
  const roles = Array.isArray(to) ? [] : (Object.keys(roleNames) as Role[]).filter((role) => can(role, to));
  return env.DB.prepare(
    `INSERT INTO team_notices (id, org_id, user_id, announcement_id, text, path, created_at)
     SELECT lower(hex(randomblob(16))), org_id, user_id, ?2, ?3, ?4, ?5 FROM members
     WHERE org_id = ?1 AND user_id IS NOT ?6 AND (user_id IN (SELECT value FROM json_each(?7)) OR role IN (SELECT value FROM json_each(?8)))
       AND NOT EXISTS (SELECT 1 FROM team_notice_off f WHERE f.org_id = members.org_id AND f.user_id = members.user_id AND f.kind = ?9)`,
  ).bind(orgId, announcementId ?? null, text.slice(0, 300), path, Date.now(), except ?? null, JSON.stringify(people), JSON.stringify(roles), kind ?? "");
}

/** The kinds this person has turned off here. */
export const noticesOff = async ({ org, user }: Member) =>
  (await env.DB.prepare("SELECT kind FROM team_notice_off WHERE org_id = ? AND user_id = ?").bind(org.id, user.id).all<{ kind: string }>()).results.map((row) => row.kind);
/** Saves the kinds this person wants. Every other kind is turned off. */
export async function chooseNotices({ org, user }: Member, input: Input) {
  const wanted = items(input.on, "kinds of notification", kindNames.length);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM team_notice_off WHERE org_id = ? AND user_id = ?").bind(org.id, user.id),
    ...kindNames.filter((kind) => !wanted.includes(kind)).map((kind) => env.DB.prepare("INSERT INTO team_notice_off (org_id, user_id, kind) VALUES (?, ?, ?)").bind(org.id, user.id, kind)),
  ]);
}

export const unreadCount = async (orgId: string, userId: string) =>
  (await env.DB.prepare("SELECT count(*) AS n FROM team_notices WHERE org_id = ? AND user_id = ? AND read_at IS NULL").bind(orgId, userId).first<{ n: number }>())?.n ?? 0;

export type NoticeRow = { id: string; text: string; path: string; created_at: number; read_at: number | null };
export async function listNotices(orgId: string, userId: string, page: number) {
  const [rows, count] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare("SELECT id, text, path, created_at, read_at FROM team_notices WHERE org_id = ? AND user_id = ? ORDER BY created_at DESC, id LIMIT ? OFFSET ?").bind(orgId, userId, NOTICES_A_PAGE, (page - 1) * NOTICES_A_PAGE),
    env.DB.prepare("SELECT count(*) AS n FROM team_notices WHERE org_id = ? AND user_id = ?").bind(orgId, userId),
  ]);
  return { notices: rows.results as NoticeRow[], total: Number(count.results[0].n) };
}

/** Marks one as read, or all of them. Read ones go after 90 days, so the list doesn't grow for ever. */
export async function markRead(orgId: string, userId: string, id: string | null) {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("UPDATE team_notices SET read_at = ?1 WHERE org_id = ?2 AND user_id = ?3 AND read_at IS NULL AND (?4 IS NULL OR id = ?4)").bind(now, orgId, userId, id),
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ? AND user_id = ? AND read_at < ?").bind(orgId, userId, now - KEEP),
  ]);
}
