import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { loggedIfChanged } from "../castings/save";
import { addDays, datesText, shortDay } from "../bookings/days";
import { worked } from "../bookings/hours";
import { readTimeText } from "../bookings/input";
import { saveHours } from "../bookings/timesheet";
import { day, type Input, text, whole } from "../input";
import { tellModel } from "../me/news";
import type { AccountVisit } from "../me/visit";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { Member } from "../types";
import type { OwnDay } from "./own-days";
import { ownDays } from "./own-days";

/* Hours a model sends from their account, and the agency's answer. Nothing counts until someone at the agency agrees. */

/** How long after a day its hours can still be sent. */
export const SEND_WITHIN = 90;
const TRIES = 10;
/** An answer that stopped halfway, for instance because the server did, can be given again after this. */
const STUCK = 60_000;

export type Sent = { id: string; job_id: string; day: string; starts: string; ends: string; break_minutes: number; note: string; state: "waiting" | "saving" | "agreed" | "refused"; reply: string };
type OwnJobRow = { id: string; title: string; starts_on: string; ends_on: string };

/** The days of their work that have come, newest first, with the hours noted for each and what they sent. */
export async function ownHours({ org_id, model_id, today }: AccountVisit): Promise<OwnDay[]> {
  const since = addDays(today, -SEND_WITHIN);
  const ask = (sql: string) => env.DB.prepare(sql).bind(org_id, model_id, since, today);
  const [jobs, noted, sent] = await env.DB.batch<unknown>([
    ask(`SELECT j.id, j.title, j.starts_on, coalesce(j.ends_on, j.starts_on) AS ends_on FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id
         WHERE jm.org_id = ?1 AND jm.model_id = ?2 AND j.status IN ('confirmed', 'done') AND coalesce(j.ends_on, j.starts_on) >= ?3 AND j.starts_on <= ?4 ORDER BY j.starts_on DESC, j.id LIMIT 200`),
    // The agency's own note on a line stays with the agency.
    ask("SELECT job_id, day, starts, ends, break_minutes FROM job_hours WHERE org_id = ?1 AND model_id = ?2 AND day BETWEEN ?3 AND ?4 LIMIT 400"),
    ask("SELECT id, job_id, day, starts, ends, break_minutes, note, state, reply FROM sent_hours WHERE org_id = ?1 AND model_id = ?2 AND day BETWEEN ?3 AND ?4 ORDER BY created_at, rowid LIMIT 2000"),
  ]);
  return ownDays({ jobs: jobs.results as OwnJobRow[], noted: noted.results as (Omit<Sent, "id" | "note" | "state" | "reply">)[], sent: sent.results as Sent[], since, today });
}

/** Sends one day's hours, or replaces the ones still waiting for that day. */
export async function sendHours(visit: AccountVisit, input: Input) {
  const { org_id, model_id, user, today } = visit;
  const job = await env.DB.prepare("SELECT j.id, j.title, j.status, j.starts_on, coalesce(j.ends_on, j.starts_on) AS ends_on FROM jobs j JOIN job_models jm ON jm.job_id = j.id AND jm.org_id = j.org_id WHERE j.org_id = ? AND jm.model_id = ? AND j.id = ? AND j.status IN ('confirmed', 'done')").bind(org_id, model_id, text(input.job, "The job", 100)).first<OwnJobRow>();
  if (!job) throw new Refuse(404, "That job isn’t one of yours, or it isn’t confirmed.");
  const on = day(input.day, "The day") as string;
  if (on < job.starts_on || on > job.ends_on) throw new Refuse(400, `That day isn’t part of the job, which is ${datesText(job.starts_on, job.ends_on)}.`);
  if (on > today) throw new Refuse(400, "That day hasn’t come yet. Send your hours once you’ve worked them.");
  if (on < addDays(today, -SEND_WITHIN)) throw new Refuse(409, `That was more than ${SEND_WITHIN} days ago. Write to your agency about it instead.`);
  const [starts, ends] = [readTimeText(input.starts, "The start"), readTimeText(input.ends, "The finish")];
  if (!starts || !ends) throw new Refuse(400, "Add when you started and finished.");
  const break_minutes = whole(input.break_minutes, "The break, in minutes,", 0, 600);
  if (worked({ starts, ends, break_minutes }) <= 0) throw new Refuse(400, "The break is as long as the day.");
  const note = text(input.note, "The note", 300, false);
  const id = newId();
  const [, made] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("DELETE FROM sent_hours WHERE org_id = ?1 AND job_id = ?2 AND model_id = ?3 AND day = ?4 AND state = 'waiting' AND NOT EXISTS (SELECT 1 FROM job_hours h WHERE h.job_id = ?2 AND h.model_id = ?3 AND h.day = ?4)").bind(org_id, job.id, model_id, on),
    // A replaced one gets a new id, so an answer to what someone saw before can't land on these.
    env.DB.prepare(
      `INSERT INTO sent_hours (id, org_id, job_id, model_id, user_id, day, starts, ends, break_minutes, note, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11
       WHERE NOT EXISTS (SELECT 1 FROM job_hours h WHERE h.job_id = ?3 AND h.model_id = ?4 AND h.day = ?6) AND NOT EXISTS (SELECT 1 FROM sent_hours s WHERE s.job_id = ?3 AND s.model_id = ?4 AND s.day = ?6 AND s.state IN ('waiting', 'saving'))
       AND (SELECT count(*) FROM sent_hours s WHERE s.job_id = ?3 AND s.model_id = ?4 AND s.day = ?6) < ${TRIES} RETURNING id`,
    ).bind(id, org_id, job.id, model_id, user.id, on, starts, ends, break_minutes, note, Date.now()),
  ]);
  if (!made.results.length) {
    const there = await env.DB.prepare("SELECT 1 AS found FROM job_hours WHERE job_id = ? AND model_id = ? AND day = ?").bind(job.id, model_id, on).first();
    throw new Refuse(409, there ? "Your agency already has hours for that day. Write to them if they’re wrong." : "These can’t be sent again just now. Load the page again, or write to your agency.");
  }
  await notify(org_id, { kind: "hours", to: "write", text: `${visit.name} sent their hours for ${job.title}, ${shortDay(on)}`, path: "bookings/hours" }).run();
  return id;
}

export async function takeBackHours({ org_id, model_id }: AccountVisit, id: string) {
  const gone = await env.DB.prepare("DELETE FROM sent_hours WHERE id = ? AND org_id = ? AND model_id = ? AND state = 'waiting' RETURNING id").bind(id, org_id, model_id).first();
  if (!gone) throw new Refuse(409, "Your agency has answered these, or they’re already gone. Load the page again.");
}

/* The agency's side. */

export const SENT_A_PAGE = 50;
export type SentRow = Sent & { model_id: string; model: string; job: string; sent_by: string | null; created_at: number; answered_at: number | null; on_it: 0 | 1; noted: string | null };
const read = `SELECT s.id, s.job_id, s.model_id, m.name AS model, j.title AS job, u.name AS sent_by, s.day, s.starts, s.ends, s.break_minutes, s.note, s.state, s.reply, s.created_at, s.answered_at,
  EXISTS (SELECT 1 FROM job_models jm WHERE jm.job_id = s.job_id AND jm.model_id = s.model_id) AS on_it,
  (SELECT h.starts || ' to ' || h.ends FROM job_hours h WHERE h.job_id = s.job_id AND h.model_id = s.model_id AND h.day = s.day) AS noted
  FROM sent_hours s JOIN models m ON m.id = s.model_id JOIN jobs j ON j.id = s.job_id LEFT JOIN users u ON u.id = s.user_id WHERE s.org_id = ?`;
/** What waits, the oldest first, and the latest that were answered. */
export async function listSentHours(orgId: string, page: number) {
  const [waiting, answered] = await env.DB.batch<SentRow>([
    env.DB.prepare(`${read} AND s.state IN ('waiting', 'saving') ORDER BY s.day, m.name, s.id LIMIT ? OFFSET ?`).bind(orgId, SENT_A_PAGE + 1, (page - 1) * SENT_A_PAGE),
    env.DB.prepare(`${read} AND s.state IN ('agreed', 'refused') ORDER BY s.answered_at DESC, s.id LIMIT 20`).bind(orgId),
  ]);
  return { waiting: waiting.results.slice(0, SENT_A_PAGE), more: waiting.results.length > SENT_A_PAGE, answered: answered.results };
}
/** How many wait, for one booking or all of them. */
export const waitingHours = async (orgId: string, jobId = "") =>
  (await env.DB.prepare("SELECT count(*) AS n FROM sent_hours WHERE org_id = ?1 AND (?2 = '' OR job_id = ?2) AND state IN ('waiting', 'saving')").bind(orgId, jobId).first<{ n: number }>())?.n ?? 0;

const DEALT = "Someone else has answered these, or the model changed them. Load the page again.";
const HAS_HOURS = "That day already has hours on the booking. Take those off first, or turn these down.";
async function find(orgId: string, id: string) {
  const found = await env.DB.prepare("SELECT s.id, s.job_id, s.model_id, m.name AS model, j.title AS job, s.day, s.starts, s.ends, s.break_minutes, s.note FROM sent_hours s JOIN models m ON m.id = s.model_id JOIN jobs j ON j.id = s.job_id WHERE s.id = ? AND s.org_id = ?").bind(id, orgId).first<Pick<SentRow, "id" | "job_id" | "model_id" | "model" | "job" | "day" | "starts" | "ends" | "break_minutes" | "note">>();
  if (!found) throw new Refuse(404, "Those hours aren’t here any more. The model may have changed them.");
  return found;
}

/**
 * Puts the hours on the booking the way anyone at the agency would, so every rule about hours holds.
 * They're marked first, so only one person can do it. A rule in the database makes them agreed when the line is written, and refuses to replace a line that was there.
 */
export async function agreeToHours(member: Member, id: string) {
  const orgId = member.org.id;
  const found = await find(orgId, id);
  const now = Date.now();
  const mine = await env.DB.prepare("UPDATE sent_hours SET state = 'saving', answered_at = ?1 WHERE id = ?2 AND org_id = ?3 AND (state = 'waiting' OR (state = 'saving' AND answered_at < ?4)) RETURNING id").bind(now, id, orgId, now - STUCK).first();
  if (!mine) throw new Refuse(409, DEALT);
  try {
    await saveHours(member, found.job_id, { model: found.model_id, day: found.day, starts: found.starts, ends: found.ends, break_minutes: found.break_minutes, note: found.note });
  } catch (error) {
    await env.DB.prepare("UPDATE sent_hours SET state = 'waiting', answered_at = NULL WHERE id = ? AND org_id = ? AND state = 'saving' AND answered_at = ?").bind(id, orgId, now).run();
    throw String(error).includes("sent_hours_taken") ? new Refuse(409, HAS_HOURS) : error;
  }
  await tellModel(orgId, found.model_id, `Your hours for ${found.job}, ${shortDay(found.day)}, were agreed.`, "hours", id).run();
}

export async function refuseHours(member: Member, id: string, input: Input) {
  const orgId = member.org.id;
  const reply = text(input.reply, "What to tell them", 300);
  const found = await find(orgId, id);
  const [changed] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("UPDATE sent_hours SET state = 'refused', reply = ?, answered_at = ? WHERE id = ? AND org_id = ? AND state = 'waiting' RETURNING id").bind(reply, Date.now(), id, orgId),
    loggedIfChanged(member, "turned down hours sent by", found.model, found.model_id),
  ]);
  if (!changed.results.length) throw new Refuse(409, DEALT);
  await tellModel(orgId, found.model_id, `Your hours for ${found.job}, ${shortDay(found.day)}, weren’t agreed: ${reply}`, "hours", id).run();
}
