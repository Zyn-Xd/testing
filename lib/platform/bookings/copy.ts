import { env } from "@/lib/server/env";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { addDays, daysBetween } from "./days";
import { bookingFields } from "./queries";
import { saveDetails } from "./save";

/**
 * Makes a new enquiry like an earlier booking: its client, active models, contacts, lists and, when a first day is given, its schedule moved
 * to match. Options, history, private links and the day the use ends stay behind, because they belong to the first booking. So do fees, unless this person can see them.
 */
export async function copyBooking(member: Member, id: unknown, starts: string | null) {
  const { org, user } = member;
  const { job, fields } = await bookingFields(org.id, id);
  const shift = starts && job.starts_on ? daysBetween(job.starts_on, starts) : null;
  const ends = starts && job.starts_on && job.ends_on ? addDays(starts, daysBetween(job.starts_on, job.ends_on)) : starts;
  const made = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO jobs (id, org_id, client_id, title, starts_on, ends_on, created_at, updated_at, branch_id) VALUES (?1, ?2, (SELECT id FROM clients WHERE id = ?3 AND org_id = ?2 AND status = 'active'), ?4, ?5, ?6, ?7, ?7, ?8)").bind(made, org.id, job.client_id, job.title, starts, ends, now, job.branch_id),
    saveDetails(org.id, made, { ...fields, usage_until: null }),
    env.DB.prepare("INSERT INTO job_models (job_id, model_id, org_id, fee) SELECT ?1, jm.model_id, jm.org_id, CASE ?4 WHEN 1 THEN jm.fee ELSE 0 END FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.job_id = ?2 AND jm.org_id = ?3 AND m.status = 'active'").bind(made, job.id, org.id, can(member.role, "money") ? 1 : 0),
    env.DB.prepare("INSERT INTO booking_contacts (id, org_id, job_id, position, name, role, phone, email, show_details) SELECT lower(hex(randomblob(16))), org_id, ?1, position, name, role, phone, email, show_details FROM booking_contacts WHERE job_id = ?2 AND org_id = ?3").bind(made, job.id, org.id),
    env.DB.prepare("INSERT INTO booking_items (id, org_id, job_id, kind, label, done, created_at) SELECT lower(hex(randomblob(16))), org_id, ?1, kind, label, 0, created_at FROM booking_items WHERE job_id = ?2 AND org_id = ?3 ORDER BY created_at, rowid").bind(made, job.id, org.id),
    ...(shift === null ? [] : [env.DB.prepare("INSERT INTO booking_schedule (id, org_id, job_id, day, time, what, place) SELECT lower(hex(randomblob(16))), org_id, ?1, date(day, ?4), time, what, place FROM booking_schedule WHERE job_id = ?2 AND org_id = ?3 ORDER BY rowid").bind(made, job.id, org.id, `${shift} days`),
      env.DB.prepare("INSERT INTO booking_days (job_id, org_id, day, call_time, location) SELECT ?1, org_id, date(day, ?4), call_time, location FROM booking_days WHERE job_id = ?2 AND org_id = ?3").bind(made, job.id, org.id, `${shift} days`)]),
    env.DB.prepare("INSERT INTO booking_history (id, org_id, job_id, user_id, action, detail, created_at) VALUES (?, ?, ?, ?, 'Copied from an earlier booking', ?, ?)").bind(newId(), org.id, made, user.id, job.title, now),
    logged(member, "Copied a booking", job.title, made),
  ]);
  return made;
}
