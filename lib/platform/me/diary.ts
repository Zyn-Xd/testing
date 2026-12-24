import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { columnOn } from "../bookings/day-times";
import { addDays, todayIn } from "../bookings/days";
import { timeText } from "../castings/rules";
import { isToken, type MadeLink, readUntil } from "../links";
import { hashToken, newId, newToken } from "../secrets";
import { agenda, type Diary, type Entry } from "./agenda";
import { diaryFile } from "./diary-file";
import type { AccountVisit, Visit } from "./visit";

/* A model's diary for any stretch of days, on screen or in their phone's own calendar. */

const MOST_LINKS = 5;
const [BEHIND, AHEAD] = [60, 400];

/** Everything between two days, both included. What isn't settled yet, such as where an option is, stays with the agency. */
export async function diaryBetween({ org_id, model_id }: Pick<Visit, "org_id" | "model_id">, from: string, to: string): Promise<Entry[]> {
  const ask = (sql: string) => env.DB.prepare(sql).bind(org_id, model_id, from, to);
  const [jobs, castings, appointments, tests, stays, dates] = await env.DB.batch<unknown>([
    ask(`SELECT j.id, j.title, j.status, j.starts_on, j.ends_on, CASE j.status WHEN 'option' THEN '' ELSE ${columnOn("call_time", "j.starts_on")} END AS call_time, CASE j.status WHEN 'option' THEN '' ELSE ${columnOn("location", "j.starts_on")} END AS location
         FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id LEFT JOIN booking_details d ON d.job_id = j.id
         WHERE jm.org_id = ?1 AND jm.model_id = ?2 AND j.status IN ('option', 'confirmed', 'done') AND coalesce(j.ends_on, j.starts_on) >= ?3 AND j.starts_on <= ?4 LIMIT 500`),
    ask(`SELECT p.id, c.title, s.day AS slot_day, s.starts AS slot_time, s.place AS slot_place FROM casting_slots s JOIN casting_people p ON p.id = s.person_id JOIN casting_invites i ON i.person_id = p.id JOIN castings c ON c.id = p.casting_id
         WHERE i.org_id = ?1 AND p.model_id = ?2 AND p.stage <> 'passed' AND s.day BETWEEN ?3 AND ?4 LIMIT 200`),
    ask(`SELECT a.id, a.kind, c.name AS client, a.day, a.starts, a.place FROM appointments a LEFT JOIN clients c ON c.id = a.client_id WHERE a.org_id = ?1 AND a.model_id = ?2 AND a.result <> 'cancelled' AND a.day BETWEEN ?3 AND ?4 LIMIT 500`),
    ask(`SELECT s.id, s.title, s.day, s.call_time, s.place FROM test_shoots s JOIN test_shoot_models m ON m.shoot_id = s.id WHERE s.org_id = ?1 AND m.model_id = ?2 AND s.status <> 'cancelled' AND s.day BETWEEN ?3 AND ?4 LIMIT 200`),
    ask(`SELECT s.id, a.name AS place, a.address, s.from_on, s.until FROM apartment_stays s JOIN apartments a ON a.id = s.apartment_id WHERE s.org_id = ?1 AND s.model_id = ?2 AND s.until >= ?3 AND s.from_on <= ?4 LIMIT 100`),
    ask(`SELECT id, kind, starts_on AS startsOn, ends_on AS endsOn, CASE by_model WHEN 1 THEN note END AS note FROM model_dates WHERE org_id = ?1 AND model_id = ?2 AND ends_on >= ?3 AND starts_on <= ?4 LIMIT 300`),
  ]);
  return agenda({
    jobs: jobs.results as Diary["jobs"],
    castings: (castings.results as (Omit<Diary["castings"][number], "slot_time"> & { slot_time: number })[]).map((c) => ({ ...c, slot_time: timeText(c.slot_time) })),
    appointments: appointments.results as Diary["appointments"],
    tests: tests.results as Diary["tests"],
    stays: stays.results as Diary["stays"],
    dates: dates.results as Diary["dates"],
  });
}

export const diaryLinks = async ({ model_id, user, today }: AccountVisit) =>
  (await env.DB.prepare("SELECT id, expires_on FROM model_calendars WHERE model_id = ? AND user_id = ? AND expires_on >= ? ORDER BY created_at").bind(model_id, user.id, today).all<MadeLink>()).results;

export async function makeDiaryLink(visit: AccountVisit, until: unknown) {
  const last = readUntil(visit, until);
  if ((await diaryLinks(visit)).length >= MOST_LINKS) throw new Refuse(409, `You can have up to ${MOST_LINKS} calendar links. Cancel one first.`);
  const token = newToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM model_calendars WHERE model_id = ? AND user_id = ? AND expires_on < ?").bind(visit.model_id, visit.user.id, visit.today),
    env.DB.prepare("INSERT INTO model_calendars (id, org_id, model_id, user_id, hash, expires_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), visit.org_id, visit.model_id, visit.user.id, await hashToken(token), last, Date.now()),
  ]);
  return `/api/s/diary/${token}`;
}
export async function cancelDiaryLink({ model_id, user }: AccountVisit, id: string) {
  const gone = await env.DB.prepare("DELETE FROM model_calendars WHERE id = ? AND model_id = ? AND user_id = ? RETURNING id").bind(id, model_id, user.id).first();
  if (!gone) throw new Refuse(404, "That link is already gone.");
}

/** The calendar behind a link. Null when it has ended, the account is closed or the model has left. */
export async function diaryForToken(token: string) {
  if (!isToken(token)) return null;
  const link = await env.DB.prepare("SELECT l.org_id, l.model_id, l.expires_on, o.name AS org, o.timezone, m.name FROM model_calendars l JOIN orgs o ON o.id = l.org_id JOIN models m ON m.id = l.model_id WHERE l.hash = ? AND m.status <> 'archived'").bind(await hashToken(token)).first<{ org_id: string; model_id: string; expires_on: string; org: string; timezone: string; name: string }>();
  if (!link) return null;
  const today = todayIn(link.timezone);
  if (link.expires_on < today) return null;
  return diaryFile(await diaryBetween(link, addDays(today, -BEHIND), addDays(today, AHEAD)), `${link.name}, ${link.org}`);
}
