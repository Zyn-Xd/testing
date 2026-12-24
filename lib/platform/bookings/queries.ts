import { env } from "@/lib/server/env";
import { Refuse } from "@/lib/server/http";
import { getCore } from "../core";
import { can } from "../permissions";
import { hashToken } from "../secrets";
import { sheetTravel } from "./travel";
import type { Member } from "../types";
import { daysOf, withDays } from "./day-times-save";
import type { CalendarEntry } from "./calendar";
import { todayIn } from "./days";
import type { BookedModel, Booking, BookingFields, BookingLine, ChecklistItem, Clash, Contact, Filters, HistoryLine, OptionDay, ScheduleItem, ShareLink, Sheet } from "./types";

export const PER_PAGE = 25;
export const MOST_IN_CALENDAR = 500;
const MOST_ON_BOARD = 200;

// A line in a list. ?1 is the workspace and ?2 today. Fees are only read for people who may see them.
const fees = ", (SELECT sum(jm.fee) FROM job_models jm WHERE jm.job_id = j.id) AS fees";
const line = (money: boolean) => `
  SELECT j.id, j.title, j.status, j.starts_on, j.ends_on, c.name AS client, coalesce(d.location, '') AS location, coalesce(d.call_time, '') AS call_time,
    (SELECT group_concat(m.name, ', ') FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.job_id = j.id) AS models,
    j.status = 'option' AND d.option_until < ?2 AS expired${money ? fees : ""}`;
const from = "FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id WHERE j.org_id = ?1";
const withModel = (n: number) => `(?${n} = '' OR EXISTS (SELECT 1 FROM job_models jm WHERE jm.job_id = j.id AND jm.model_id = ?${n}))`;
const overlaps = (a: number, b: number) => `(?${a} = '' OR coalesce(j.ends_on, j.starts_on) >= ?${a}) AND (?${b} = '' OR j.starts_on <= ?${b})`;
const matching = `${from} AND (?3 = '' OR j.status = ?3) AND (?4 = '' OR j.client_id = ?4) AND ${withModel(5)} AND ${overlaps(6, 7)}
  AND (?8 = '' OR instr(lower(j.title || ' ' || coalesce(c.name, '') || ' ' || coalesce(d.location, '')), lower(?8)) > 0)
  AND (?9 = '' OR j.branch_id = ?9 OR (?9 = 'none' AND j.branch_id IS NULL))`;

type RawLine = Omit<BookingLine, "expired"> & { expired: number | null };
const toLine = (row: RawLine): BookingLine => ({ ...row, expired: Boolean(row.expired) });
const values = ({ org }: Member, f: Filters) => [org.id, todayIn(org.timezone), f.status, f.client, f.model, f.from, f.to, f.q, f.branch];

/** One page of bookings: those without dates first, then the latest dates. */
export async function listBookings(member: Member, filters: Filters) {
  const [rows, count] = await env.DB.batch<RawLine & { total: number }>([
    env.DB.prepare(`${line(can(member.role, "money"))} ${matching} ORDER BY j.starts_on IS NOT NULL, j.starts_on DESC, j.created_at DESC, j.id LIMIT ${PER_PAGE} OFFSET ?10`).bind(...values(member, filters), (filters.page - 1) * PER_PAGE),
    env.DB.prepare(`SELECT count(*) AS total, ?2 AS today ${matching}`).bind(...values(member, filters)),
  ]);
  const total = count.results[0].total;
  return { bookings: rows.results.map(toLine), total, pages: Math.max(1, Math.ceil(total / PER_PAGE)) };
}

/** Everything that matches the filters, for a spreadsheet, in the list's order. */
export const exportLines = async (member: Member, filters: Filters) =>
  (await env.DB.prepare(`${line(can(member.role, "money"))} ${matching} ORDER BY j.starts_on IS NOT NULL, j.starts_on DESC, j.created_at DESC, j.id LIMIT 10000`).bind(...values(member, filters)).all<RawLine>()).results.map(toLine);

/** The board: the soonest open bookings, and the latest finished ones. A model or branch narrows both. */
export async function boardBookings(member: Member, { model, branch }: Pick<Filters, "model" | "branch">) {
  const values = [member.org.id, todayIn(member.org.timezone), model, branch];
  const only = `${from} AND ${withModel(3)} AND (?4 = '' OR j.branch_id = ?4 OR (?4 = 'none' AND j.branch_id IS NULL))`;
  const [open, closed] = await env.DB.batch<RawLine>([
    env.DB.prepare(`${line(false)} ${only} AND j.status IN ('enquiry', 'option', 'confirmed') ORDER BY j.starts_on IS NULL, j.starts_on, j.id LIMIT ${MOST_ON_BOARD}`).bind(...values),
    env.DB.prepare(`${line(false)} ${only} AND j.status IN ('done', 'cancelled') ORDER BY j.updated_at DESC, j.id LIMIT 30`).bind(...values),
  ]);
  return { bookings: [...open.results, ...closed.results].map(toLine), full: open.results.length === MOST_ON_BOARD };
}

/** Bookings with a day in this stretch, leaving out cancelled ones. */
export const bookingsBetween = async ({ org }: Member, first: string, last: string, model: string) =>
  (await env.DB.prepare(`${line(false)} ${from} AND j.status <> 'cancelled' AND j.starts_on IS NOT NULL AND ${overlaps(3, 4)} AND ${withModel(5)} ORDER BY j.starts_on, call_time, j.title LIMIT ${MOST_IN_CALENDAR}`)
    .bind(org.id, todayIn(org.timezone), first, last, model).all<RawLine>()).results.map(toLine);

/** For the calendar file: everything that matches the filters and has dates. Cancelled ones only if asked for. */
export const calendarEntries = async (member: Member, filters: Filters) =>
  (await withDays(member.org.id, (await env.DB.prepare(`${line(false)} ${matching} AND j.starts_on IS NOT NULL AND (?3 = 'cancelled' OR j.status <> 'cancelled') ORDER BY j.starts_on DESC LIMIT 1000`).bind(...values(member, filters)).all<RawLine>()).results))
    .map((row): CalendarEntry => ({ ...row, models: row.models ?? "" }));

/** Confirmed or done bookings that already have one of these models on one of these days. */
export const findClashes = async (orgId: string, jobId: string, models: string[], starts: string, ends: string) =>
  (await env.DB.prepare(`
    SELECT m.id AS model_id, m.name, j.id AS job_id, j.title, j.starts_on, coalesce(j.ends_on, j.starts_on) AS ends_on
    FROM job_models jm JOIN jobs j ON j.id = jm.job_id JOIN models m ON m.id = jm.model_id
    WHERE jm.org_id = ?1 AND j.org_id = ?1 AND j.id <> ?2 AND j.status IN ('confirmed', 'done') AND jm.model_id IN (SELECT value FROM json_each(?3))
      AND j.starts_on <= ?5 AND coalesce(j.ends_on, j.starts_on) >= ?4
    ORDER BY j.starts_on, m.name LIMIT 50`).bind(orgId, jobId, JSON.stringify(models), starts, ends).all<Clash>()).results;

type Details = Omit<BookingFields, "title" | "client_id" | "starts_on" | "ends_on"> & { option_until: string | null };
const noDetails: Details = { location: "", call_time: "", usage_media: "", usage_territory: "", usage_length: "", usage_until: null, notes: "", sheet_notes: "", option_until: null };

/** A booking's own fields, enough for the edit form and for comparing before and after. */
export async function bookingFields(orgId: string, id: unknown) {
  const job = await getCore("jobs", orgId, id);
  const [details, client] = await Promise.all([
    env.DB.prepare("SELECT location, call_time, usage_media, usage_territory, usage_length, usage_until, notes, sheet_notes, option_until FROM booking_details WHERE job_id = ? AND org_id = ?").bind(job.id, orgId).first<Details>(),
    env.DB.prepare("SELECT name FROM clients WHERE id = ? AND org_id = ?").bind(job.client_id, orgId).first<{ name: string }>(),
  ]);
  return { job, fields: { ...noDetails, ...details, title: job.title, client_id: job.client_id, starts_on: job.starts_on, ends_on: job.ends_on, client: client?.name ?? null } };
}

/** Only what the edit form changes. Placing options or renaming the client elsewhere shouldn’t stop someone saving. */
export const editable = ({ client: _client, option_until: _until, ...fields }: Awaited<ReturnType<typeof bookingFields>>["fields"]): BookingFields => fields;

const rows = async <T,>(sql: string, ...binds: unknown[]) => (await env.DB.prepare(sql).bind(...binds).all<T>()).results;
const scheduleOf = (orgId: string, id: string) => rows<ScheduleItem>("SELECT day, time, what, place FROM booking_schedule WHERE job_id = ? AND org_id = ? ORDER BY day, time, rowid", id, orgId);

/** Everything about one booking. Fees are left out for people who may not see them. */
export async function loadBooking({ org, role }: Member, id: unknown): Promise<Booking> {
  const { job, fields } = await bookingFields(org.id, id);
  const [days, models, options, schedule, contacts, items, shares, history] = await Promise.all([
    daysOf(org.id, job.id),
    rows<BookedModel>(`SELECT m.id AS model_id, m.name${can(role, "money") ? ", jm.fee" : ""}, r.answer, r.note AS reply FROM job_models jm JOIN models m ON m.id = jm.model_id JOIN jobs j ON j.id = jm.job_id LEFT JOIN job_replies r ON r.job_id = jm.job_id AND r.model_id = jm.model_id AND r.starts_on IS j.starts_on AND r.ends_on IS j.ends_on WHERE jm.job_id = ? AND jm.org_id = ? ORDER BY m.name, m.id`, job.id, org.id),
    rows<OptionDay>(`
      SELECT o.model_id, o.day, o.expires_on, CASE WHEN o.released = 1 THEN 'released' WHEN o.expires_on < ?3 THEN 'expired' ELSE 'live' END AS state,
        1 + (SELECT count(*) FROM booking_options a WHERE a.org_id = o.org_id AND a.model_id = o.model_id AND a.day = o.day AND a.place < o.place AND a.released = 0 AND (a.expires_on IS NULL OR a.expires_on >= ?3)) AS rank
      FROM booking_options o WHERE o.job_id = ?1 AND o.org_id = ?2 ORDER BY o.model_id, o.day`, job.id, org.id, todayIn(org.timezone)),
    scheduleOf(org.id, job.id),
    rows<Omit<Contact, "show_details"> & { show_details: number }>("SELECT name, role, phone, email, show_details FROM booking_contacts WHERE job_id = ? AND org_id = ? ORDER BY position", job.id, org.id),
    rows<Omit<ChecklistItem, "done"> & { done: number }>("SELECT id, kind, label, done FROM booking_items WHERE job_id = ? AND org_id = ? ORDER BY created_at, rowid", job.id, org.id),
    rows<ShareLink>("SELECT id, expires_on, created_at FROM booking_shares WHERE job_id = ? AND org_id = ? AND expires_on >= ? ORDER BY created_at", job.id, org.id, todayIn(org.timezone)),
    rows<HistoryLine>("SELECT h.id, u.name AS who, h.action, h.detail, h.created_at FROM booking_history h LEFT JOIN users u ON u.id = h.user_id WHERE h.job_id = ? AND h.org_id = ? ORDER BY h.created_at DESC, h.rowid DESC LIMIT 100", job.id, org.id),
  ]);
  const clashes = job.starts_on && job.status !== "cancelled" ? await findClashes(org.id, job.id, models.map((m) => m.model_id), job.starts_on, job.ends_on ?? job.starts_on) : [];
  return {
    ...fields, id: job.id, status: job.status, branch_id: job.branch_id, created_at: job.created_at, updated_at: job.updated_at, models, options, clashes, days, schedule, shares, history,
    contacts: contacts.map((c) => ({ ...c, show_details: Boolean(c.show_details) })),
    items: items.map((i) => ({ ...i, done: Boolean(i.done) })),
  };
}

/** The call sheet, for the print page and the private link alike. A contact's phone and email are only read if someone chose to show them. */
export async function loadSheet(orgId: string, id: unknown): Promise<Sheet> {
  const row = typeof id === "string" ? await env.DB.prepare(`
    SELECT j.id, j.title, j.status, j.starts_on, j.ends_on, j.updated_at, o.name AS org, c.name AS client, coalesce(d.location, '') AS location, coalesce(d.call_time, '') AS call_time,
      coalesce(d.usage_media, '') AS usage_media, coalesce(d.usage_territory, '') AS usage_territory, coalesce(d.usage_length, '') AS usage_length, coalesce(d.sheet_notes, '') AS sheet_notes
    FROM jobs j JOIN orgs o ON o.id = j.org_id LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id WHERE j.id = ? AND j.org_id = ?`)
    .bind(id, orgId).first<Omit<Sheet, "models" | "days" | "schedule" | "travel" | "contacts" | "items">>() : null;
  if (!row) throw new Refuse(404, "That booking doesn’t exist.");
  const [days, models, schedule, travel, contacts, items] = await Promise.all([
    daysOf(orgId, row.id),
    rows<{ name: string }>("SELECT m.name FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.job_id = ? AND jm.org_id = ? ORDER BY m.name", row.id, orgId),
    scheduleOf(orgId, row.id),
    sheetTravel(orgId, row.id),
    rows<Sheet["contacts"][number]>("SELECT name, role, CASE show_details WHEN 1 THEN phone ELSE '' END AS phone, CASE show_details WHEN 1 THEN email ELSE '' END AS email FROM booking_contacts WHERE job_id = ? AND org_id = ? ORDER BY position", row.id, orgId),
    rows<Sheet["items"][number]>("SELECT kind, label FROM booking_items WHERE job_id = ? AND org_id = ? ORDER BY created_at, rowid", row.id, orgId),
  ]);
  return { ...row, models: models.map((m) => m.name), days, schedule, travel, contacts, items };
}

/** Opens a private link. Null when it is wrong, cancelled or past its end date. */
export async function sheetForToken(token: string): Promise<Sheet | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const share = await env.DB.prepare("SELECT s.org_id, s.job_id, s.expires_on, o.timezone FROM booking_shares s JOIN orgs o ON o.id = s.org_id WHERE s.hash = ?").bind(await hashToken(token)).first<{ org_id: string; job_id: string; expires_on: string; timezone: string }>();
  return share && share.expires_on >= todayIn(share.timezone) ? loadSheet(share.org_id, share.job_id) : null;
}
export const sheetEntry = (sheet: Sheet): CalendarEntry => ({ ...sheet, models: sheet.models.join(", ") });
