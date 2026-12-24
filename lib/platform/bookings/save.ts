import { env, type Statement } from "@/lib/server/env";
import { Refuse } from "@/lib/server/http";
import { getCore } from "../core";
import { tellAboutJob, tellJobGone } from "../me/news";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { JobRow, Member } from "../types";
import { datesText, todayIn } from "./days";
import { findClashes } from "./queries";
import type { BookingFields } from "./types";

// In every statement below: ?1 is the booking, ?2 the workspace, ?3 today, ?4 the person, ?5 the time now.
const live = (row: "o" | "b") => `${row}.released = 0 AND (${row}.expires_on IS NULL OR ${row}.expires_on >= ?3)`;
const own = "o.job_id = ?1 AND o.org_id = ?2";
/** Options this booking shouldn't hold any more: it left the option status, its dates moved, or the model came off it. */
const stale = `${own} AND NOT EXISTS (SELECT 1 FROM jobs j JOIN job_models m ON m.job_id = j.id WHERE j.id = o.job_id AND m.model_id = o.model_id AND j.status = 'option' AND o.day BETWEEN j.starts_on AND coalesce(j.ends_on, j.starts_on))`;
const nextPlace = "(SELECT coalesce(max(x.place), 0) + 1 FROM booking_options x WHERE x.org_id = o.org_id AND x.model_id = o.model_id AND x.day = o.day)";

/** Tells the bookings waiting behind these options that they moved up. Run it before the options go. */
const movedUp = (where: string) => `
  INSERT INTO booking_history (id, org_id, job_id, user_id, action, detail, created_at)
  SELECT lower(hex(randomblob(16))), b.org_id, b.job_id, ?4,
    CASE (SELECT status FROM jobs WHERE id = ?1) WHEN 'confirmed' THEN 'Another booking was confirmed' ELSE 'Option moved up' END,
    m.name || ', ' || count(*) || CASE count(*) WHEN 1 THEN ' day' ELSE ' days' END, ?5
  FROM booking_options o
  JOIN booking_options b ON b.org_id = o.org_id AND b.model_id = o.model_id AND b.day = o.day AND b.place > o.place
  JOIN models m ON m.id = b.model_id
  WHERE ${where} AND ${live("o")} AND ${live("b")}
  GROUP BY b.job_id, b.model_id`;

/** Models with dates on a confirmed booking must be free of other confirmed bookings. Confirmed bookings and options need dates and a model. */
const sound = `
  SELECT 1 FROM jobs j WHERE j.id = ?1 AND j.org_id = ?2 AND (j.status IN ('enquiry', 'cancelled') OR (
    j.starts_on IS NOT NULL AND EXISTS (SELECT 1 FROM job_models m WHERE m.job_id = j.id) AND (j.status = 'option' OR NOT EXISTS (
      SELECT 1 FROM job_models mine
      JOIN job_models theirs ON theirs.org_id = mine.org_id AND theirs.model_id = mine.model_id AND theirs.job_id <> mine.job_id
      JOIN jobs other ON other.id = theirs.job_id
      WHERE mine.job_id = j.id AND other.status IN ('confirmed', 'done')
        AND other.starts_on <= coalesce(j.ends_on, j.starts_on) AND coalesce(other.ends_on, other.starts_on) >= j.starts_on))))`;

type Change = {
  member: Member;
  job: JobRow;
  action: string;
  detail?: string;
  statements: Statement[];
  /** Set when the change touches status, dates or models: what they will be, to explain a clash. */
  becomes?: { starts_on: string | null; ends_on: string | null; models: string[] };
};

/**
 * Saves a change with its line of history, all or nothing. The line's action is only filled in while the booking still has
 * the status we read, and stays filled in only if the result has no clash. Otherwise the database refuses the empty action
 * and undoes everything, so two people confirming at once can't both succeed.
 */
export async function saveChange({ member, job, action, detail = "", statements, becomes }: Change) {
  const { org, user } = member;
  const line = newId();
  const now = Date.now();
  const facts = [job.id, org.id, todayIn(org.timezone), user.id, now];
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO booking_history (id, org_id, job_id, user_id, action, detail, created_at) VALUES (?1, ?2, ?3, ?4, (SELECT ?5 FROM jobs WHERE id = ?3 AND org_id = ?2 AND status = ?6), ?7, ?8)")
        .bind(line, org.id, job.id, user.id, action, job.status, detail.slice(0, 2000), now),
      ...statements,
      ...(becomes
        ? [
            env.DB.prepare(movedUp(stale)).bind(...facts),
            env.DB.prepare(`DELETE FROM booking_options AS o WHERE ${stale}`).bind(job.id, org.id),
            env.DB.prepare(`
              WITH RECURSIVE days(day, last) AS (
                SELECT starts_on, coalesce(ends_on, starts_on) FROM jobs WHERE id = ?1 AND org_id = ?2 AND status = 'option' AND starts_on IS NOT NULL
                UNION ALL SELECT date(day, '+1 day'), last FROM days WHERE day < last LIMIT 366)
              INSERT INTO booking_options (id, org_id, job_id, model_id, day, place, expires_on, created_at)
              SELECT lower(hex(randomblob(16))), ?2, ?1, m.model_id, days.day,
                (SELECT coalesce(max(x.place), 0) + 1 FROM booking_options x WHERE x.org_id = ?2 AND x.model_id = m.model_id AND x.day = days.day),
                (SELECT option_until FROM booking_details WHERE job_id = ?1), ?3
              FROM days JOIN job_models m ON m.job_id = ?1
              WHERE NOT EXISTS (SELECT 1 FROM booking_options e WHERE e.job_id = ?1 AND e.model_id = m.model_id AND e.day = days.day)`).bind(job.id, org.id, now),
            env.DB.prepare(`UPDATE booking_history SET action = CASE WHEN EXISTS (${sound}) THEN action END WHERE id = ?3`).bind(job.id, org.id, line),
            tellAboutJob(org.id, job.id, datesText(becomes.starts_on, becomes.ends_on)),
          ]
        : []),
      env.DB.prepare("UPDATE jobs SET updated_at = ? WHERE id = ? AND org_id = ?").bind(now, job.id, org.id),
      logged(member, action, job.title, job.id),
    ]);
  } catch (error) {
    if (!String(error).includes("booking_history.action")) throw error;
    await getCore("jobs", org.id, job.id); // A 404 if it was deleted meanwhile.
    const clashes = becomes?.starts_on ? await findClashes(org.id, job.id, becomes.models, becomes.starts_on, becomes.ends_on ?? becomes.starts_on) : [];
    if (clashes.length) throw new Refuse(409, clashes.slice(0, 5).map((c) => `${c.name} is already confirmed for “${c.title}” on ${datesText(c.starts_on, c.ends_on)}.`).join(" "));
    if (becomes && !(becomes.starts_on && becomes.models.length) && job.status !== "enquiry" && job.status !== "cancelled") throw new Refuse(409, "An option or confirmed booking needs dates and at least one model. Move it back to enquiry or cancel it first.");
    throw new Refuse(409, "Someone else just changed this booking. Open it again to see how it is now.");
  }
}

export const modelIds = async (orgId: string, jobId: string) =>
  (await env.DB.prepare("SELECT model_id FROM job_models WHERE org_id = ? AND job_id = ?").bind(orgId, jobId).all<{ model_id: string }>()).results.map((row) => row.model_id);

/** Saves the fields that live beside the shared jobs table. */
export const saveDetails = (orgId: string, jobId: string, f: BookingFields) =>
  env.DB.prepare(`
    INSERT INTO booking_details (job_id, org_id, location, call_time, usage_media, usage_territory, usage_length, usage_until, notes, sheet_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (job_id) DO UPDATE SET location = excluded.location, call_time = excluded.call_time, usage_media = excluded.usage_media, usage_territory = excluded.usage_territory, usage_length = excluded.usage_length, usage_until = excluded.usage_until, notes = excluded.notes, sheet_notes = excluded.sheet_notes`)
    .bind(jobId, orgId, f.location, f.call_time, f.usage_media, f.usage_territory, f.usage_length, f.usage_until, f.notes, f.sheet_notes);

/** Sets how long this booking's options hold. One that had already run out lost its place, so it goes to the back. */
export const holdUntil = ({ org }: Member, jobId: string, until: string | null) => [
  env.DB.prepare("INSERT INTO booking_details (job_id, org_id, option_until) VALUES (?, ?, ?) ON CONFLICT (job_id) DO UPDATE SET option_until = excluded.option_until").bind(jobId, org.id, until),
  env.DB.prepare(`UPDATE booking_options AS o SET place = ${nextPlace} WHERE ${own} AND o.released = 0 AND o.expires_on < ?3`).bind(jobId, org.id, todayIn(org.timezone)),
  env.DB.prepare(`UPDATE booking_options AS o SET expires_on = ?3 WHERE ${own}`).bind(jobId, org.id, until),
];

type Span = { model: string; from: string; to: string };
const span = `${own} AND o.model_id = ?6 AND o.day BETWEEN ?7 AND ?8`;
export const releaseOptions = ({ org, user }: Member, jobId: string, { model, from, to }: Span) => [
  env.DB.prepare(movedUp(span)).bind(jobId, org.id, todayIn(org.timezone), user.id, Date.now(), model, from, to),
  env.DB.prepare(`UPDATE booking_options AS o SET released = 1 WHERE ${own} AND o.model_id = ?3 AND o.day BETWEEN ?4 AND ?5`).bind(jobId, org.id, model, from, to),
];
/** Puts released options back, behind anyone who took one since. */
export const placeAgain = ({ org }: Member, jobId: string, { model, from, to }: Span) => [
  env.DB.prepare(`UPDATE booking_options AS o SET released = 0, place = ${nextPlace} WHERE ${own} AND o.model_id = ?3 AND o.day BETWEEN ?4 AND ?5 AND o.released = 1`).bind(jobId, org.id, model, from, to),
];

/** Puts live options ahead of everyone else's, and tells the bookings that were in front. Places only have to be in order, so they may go below 1. */
export const moveFirst = ({ org, user }: Member, jobId: string, { model, from, to }: Span) => [
  env.DB.prepare(`
    INSERT INTO booking_history (id, org_id, job_id, user_id, action, detail, created_at)
    SELECT lower(hex(randomblob(16))), b.org_id, b.job_id, ?4, 'Another option was put first', m.name || ', ' || count(*) || CASE count(*) WHEN 1 THEN ' day' ELSE ' days' END, ?5
    FROM booking_options o
    JOIN booking_options b ON b.org_id = o.org_id AND b.model_id = o.model_id AND b.day = o.day AND b.place < o.place
    JOIN models m ON m.id = b.model_id
    WHERE ${span} AND ${live("o")} AND ${live("b")} GROUP BY b.job_id`).bind(jobId, org.id, todayIn(org.timezone), user.id, Date.now(), model, from, to),
  env.DB.prepare(`UPDATE booking_options AS o SET place = (SELECT min(x.place) - 1 FROM booking_options x WHERE x.org_id = o.org_id AND x.model_id = o.model_id AND x.day = o.day) WHERE ${own} AND o.model_id = ?4 AND o.day BETWEEN ?5 AND ?6 AND ${live("o")}`).bind(jobId, org.id, todayIn(org.timezone), model, from, to),
];

/** Deletes a booking with everything on it. Bookings waiting behind its options are told they moved up. */
export async function deleteBooking(member: Member, job: JobRow) {
  const { org, user } = member;
  try {
    await env.DB.batch([
      env.DB.prepare(movedUp(own)).bind(job.id, org.id, todayIn(org.timezone), user.id, Date.now()),
      tellJobGone(org.id, job.id, todayIn(org.timezone)),
      env.DB.prepare("DELETE FROM jobs WHERE id = ? AND org_id = ?").bind(job.id, org.id),
      logged(member, "Deleted a booking", job.title, job.id),
    ]);
  } catch (error) {
    if (String(error).includes("FOREIGN KEY")) throw new Refuse(409, "Something else, such as an invoice, needs this booking. Cancel it instead.");
    throw error;
  }
}
