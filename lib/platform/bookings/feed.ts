import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { isToken, type MadeLink, readUntil } from "../links";
import { logged } from "../orgs";
import { hashToken, newId, newToken } from "../secrets";
import type { Member } from "../types";
import { bookingsCalendar, type CalendarEntry } from "./calendar";
import { withDays } from "./day-times-save";
import { addDays, todayIn } from "./days";

/* A calendar that a phone or computer keeps up to date by itself. It belongs to one person and stops when they leave the workspace. */

const MOST = 5;
const PAST_DAYS = 90;
const ENTRIES = 1000;

export const calendarLinks = async ({ org, user }: Member) =>
  (await env.DB.prepare("SELECT id, expires_on FROM calendar_links WHERE org_id = ? AND user_id = ? AND expires_on >= ? ORDER BY created_at").bind(org.id, user.id, todayIn(org.timezone)).all<MadeLink>()).results;

export async function makeCalendarLink(member: Member, until: unknown) {
  const { org, user } = member;
  const last = readUntil(org, until);
  if ((await calendarLinks(member)).length >= MOST) throw new Refuse(409, `You can have up to ${MOST} calendar links. Cancel one first.`);
  const token = newToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM calendar_links WHERE org_id = ? AND user_id = ? AND expires_on < ?").bind(org.id, user.id, todayIn(org.timezone)),
    env.DB.prepare("INSERT INTO calendar_links (id, org_id, user_id, hash, expires_on, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(newId(), org.id, user.id, await hashToken(token), last, Date.now()),
    logged(member, "Made a calendar link", user.name),
  ]);
  return `/api/s/calendar/${token}`;
}
export async function cancelCalendarLink(member: Member, id: string) {
  const values = [id, member.org.id, member.user.id];
  if (!(await env.DB.prepare("SELECT 1 AS found FROM calendar_links WHERE id = ? AND org_id = ? AND user_id = ?").bind(...values).first())) throw new Refuse(404, "That link is already gone.");
  await env.DB.batch([env.DB.prepare("DELETE FROM calendar_links WHERE id = ? AND org_id = ? AND user_id = ?").bind(...values), logged(member, "Cancelled a calendar link", member.user.name)]);
}

/** The calendar behind a link: options and confirmed work from the last three months on. Null when the link has ended. */
export async function calendarForToken(token: string) {
  if (!isToken(token)) return null;
  const link = await env.DB.prepare("SELECT l.org_id, l.expires_on, o.name, o.timezone FROM calendar_links l JOIN orgs o ON o.id = l.org_id JOIN members m ON m.org_id = l.org_id AND m.user_id = l.user_id WHERE l.hash = ?").bind(await hashToken(token)).first<{ org_id: string; expires_on: string; name: string; timezone: string }>();
  if (!link) return null;
  const today = todayIn(link.timezone);
  if (link.expires_on < today) return null;
  const { results } = await env.DB.prepare(
    `SELECT j.id, j.title, j.status, j.starts_on, j.ends_on, c.name AS client, coalesce(d.location, '') AS location, coalesce(d.call_time, '') AS call_time,
      coalesce((SELECT group_concat(name, ', ') FROM (SELECT m.name FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.job_id = j.id AND jm.org_id = j.org_id ORDER BY m.name)), '') AS models
     FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id AND d.org_id = j.org_id
     WHERE j.org_id = ?1 AND j.status IN ('option', 'confirmed', 'done') AND coalesce(j.ends_on, j.starts_on) >= ?2 ORDER BY j.starts_on, j.id LIMIT ${ENTRIES}`,
  ).bind(link.org_id, addDays(today, -PAST_DAYS)).all<CalendarEntry>();
  return bookingsCalendar(await withDays(link.org_id, results), new Date(), `${link.name} bookings`);
}
