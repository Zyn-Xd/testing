import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import type { BookingDay } from "../bookings/day-times";
import { shortDay, todayIn } from "../bookings/days";
import { ownStays } from "../apartments/apartments";
import { ownAppointments } from "../appointments/appointments";
import { ownMemos } from "../bookings/memos";
import { ownTravel } from "../bookings/travel";
import type { Travel } from "../bookings/travel-words";
import { timeText } from "../castings/rules";
import { getCore } from "../core";
import { isToken, type MadeLink, readUntil } from "../links";
import { logged } from "../orgs";
import { hashToken, newId, newToken } from "../secrets";
import type { Visit } from "../me/visit";
import { ownShoots } from "../tests/shoots";
import { notify } from "../team/notify";
import type { Member } from "../types";
import { ownConsents } from "./consents";
import type { Reply } from "./answers";
import type { ModelDate } from "./types";

/* What a model sees of their own work: by a private link without an account, or signed in. It never has staff notes, and fees only in a deal memo that was written for them. */

const MOST_LINKS = 5;
const MOST_DATES = 60;

export const modelLinks = async ({ org }: Member, modelId: string) =>
  (await env.DB.prepare("SELECT id, expires_on FROM model_links WHERE org_id = ? AND model_id = ? AND expires_on >= ? ORDER BY created_at").bind(org.id, modelId, todayIn(org.timezone)).all<MadeLink>()).results;

/** Makes a link and answers with its address. This is the only time it can be seen. */
export async function makeModelLink(member: Member, id: string, until: unknown) {
  const model = await getCore("models", member.org.id, id);
  if (model.status === "archived") throw new Refuse(409, "This model is archived.");
  const last = readUntil(member.org, until);
  if ((await modelLinks(member, model.id)).length >= MOST_LINKS) throw new Refuse(409, `A model can have up to ${MOST_LINKS} links. Cancel one first.`);
  const token = newToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM model_links WHERE org_id = ? AND model_id = ? AND expires_on < ?").bind(member.org.id, model.id, todayIn(member.org.timezone)),
    env.DB.prepare("INSERT INTO model_links (id, org_id, model_id, hash, expires_on, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, model.id, await hashToken(token), last, Date.now()),
    logged(member, "made a private page link for", model.name, model.id),
  ]);
  return `/s/models/${token}`;
}
export async function cancelModelLink(member: Member, id: string, link: string) {
  const model = await getCore("models", member.org.id, id);
  if (!(await env.DB.prepare("SELECT 1 AS found FROM model_links WHERE id = ? AND model_id = ? AND org_id = ?").bind(link, model.id, member.org.id).first())) throw new Refuse(404, "That link is already gone.");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM model_links WHERE id = ? AND model_id = ? AND org_id = ?").bind(link, model.id, member.org.id),
    logged(member, "cancelled a private page link for", model.name, model.id),
  ]);
}

type Opened = Visit & { expires_on: string };
/** Who a link belongs to. Null when it is wrong, cancelled or past its last day, or the model has left. */
export async function openLink(token: unknown): Promise<Opened | null> {
  if (!isToken(token)) return null;
  const row = await env.DB.prepare("SELECT l.org_id, o.name AS org, o.timezone, o.currency, l.model_id, m.name, l.expires_on FROM model_links l JOIN orgs o ON o.id = l.org_id JOIN models m ON m.id = l.model_id AND m.org_id = l.org_id WHERE l.hash = ? AND m.status <> 'archived'").bind(await hashToken(token)).first<Omit<Opened, "today">>();
  const today = row ? todayIn(row.timezone) : "";
  return row && row.expires_on >= today ? { ...row, today } : null;
}
export async function needLink(token: unknown) {
  const found = await openLink(token);
  if (!found) throw new Refuse(404, "This link has ended. Ask your agency for a new one.");
  return found;
}

export type OwnJob = { id: string; title: string; status: "option" | "confirmed"; starts_on: string; ends_on: string | null; client: string | null; location: string; call_time: string; sheet_notes: string; days: BookingDay[]; schedule: { day: string; time: string; what: string; place: string }[]; travel: Travel[]; reply: Reply | null };
/** A casting they were invited to. The client and the full brief stay with the agency. */
export type OwnCasting = { id: string; title: string; role: string; needs: string; location: string; shoot_from: string | null; shoot_to: string | null; slot: string | null; slot_day: string | null; slot_time: string; slot_place: string; reply: Reply | null };
/** `note` is only there on dates the model wrote themselves. */
export type OwnDate = Omit<ModelDate, "note"> & { note: string | null; mine: boolean };

type Answered = { answer: Reply["answer"] | null; reply_note: string };
const withReply = <T extends Answered>({ answer, reply_note, ...row }: T) => ({ ...row, reply: answer && { answer, note: reply_note } });

const ownDays = async ({ org_id, model_id, today }: Visit) =>
  (await env.DB.prepare("SELECT x.job_id, x.day, x.call_time, x.location FROM booking_days x JOIN jobs j ON j.id = x.job_id AND j.org_id = x.org_id JOIN job_models jm ON jm.job_id = j.id AND jm.org_id = j.org_id WHERE x.org_id = ? AND jm.model_id = ? AND j.status = 'confirmed' AND x.day >= ? ORDER BY x.day LIMIT 1000").bind(org_id, model_id, today).all<BookingDay & { job_id: string }>()).results;

export type OwnWork = Awaited<ReturnType<typeof loadOwnWork>>;
/** Everything coming up for a model that they may know about. */
export async function loadOwnWork(link: Visit) {
  const { today } = link;
  const given = [link.org_id, link.model_id, today];
  const [jobs, schedule, dates, castings] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(
      `SELECT j.id, j.title, j.status, j.starts_on, j.ends_on, c.name AS client, coalesce(d.location, '') AS location, coalesce(d.call_time, '') AS call_time, coalesce(d.sheet_notes, '') AS sheet_notes, r.answer, r.note AS reply_note
       FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id AND d.org_id = j.org_id
       LEFT JOIN job_replies r ON r.job_id = j.id AND r.model_id = jm.model_id AND r.starts_on IS j.starts_on AND r.ends_on IS j.ends_on
       WHERE jm.org_id = ?1 AND jm.model_id = ?2 AND j.status IN ('option', 'confirmed') AND coalesce(j.ends_on, j.starts_on) >= ?3 ORDER BY j.starts_on, j.id LIMIT 100`,
    ).bind(...given),
    env.DB.prepare(
      `SELECT s.job_id, s.day, s.time, s.what, s.place FROM booking_schedule s JOIN jobs j ON j.id = s.job_id AND j.org_id = s.org_id JOIN job_models jm ON jm.job_id = j.id AND jm.org_id = j.org_id
       WHERE s.org_id = ?1 AND jm.model_id = ?2 AND j.status = 'confirmed' AND coalesce(j.ends_on, j.starts_on) >= ?3 ORDER BY s.day, s.time, s.rowid LIMIT 1000`,
    ).bind(...given),
    env.DB.prepare(`SELECT id, kind, starts_on AS startsOn, ends_on AS endsOn, CASE by_model WHEN 1 THEN note END AS note, by_model AS mine FROM model_dates WHERE org_id = ?1 AND model_id = ?2 AND ends_on >= ?3 ORDER BY starts_on, id LIMIT 200`).bind(...given),
    env.DB.prepare(
      `SELECT p.id, c.title, r.name AS role, r.needs, c.location, c.shoot_from, c.shoot_to, i.answer, i.note AS reply_note,
        (SELECT s.day || '|' || s.starts || '|' || s.place FROM casting_slots s WHERE s.person_id = p.id AND s.day >= ?3 ORDER BY s.day, s.starts LIMIT 1) AS slot
       FROM casting_invites i JOIN casting_people p ON p.id = i.person_id JOIN castings c ON c.id = p.casting_id JOIN casting_roles r ON r.id = p.role_id
       WHERE i.org_id = ?1 AND p.model_id = ?2 AND p.stage <> 'passed' AND c.status = 'open' ORDER BY i.invited_at DESC LIMIT 50`,
    ).bind(...given),
  ]);
  const [days, trips, memos, consents, stays, tests, appointments] = await Promise.all([ownDays(link), ownTravel(link.org_id, link.model_id, today), ownMemos(link.org_id, link.model_id, today), ownConsents(link.org_id, link.model_id, today), ownStays(link.org_id, link.model_id, today), ownShoots(link.org_id, link.model_id, today), ownAppointments(link.org_id, link.model_id, today)]);
  const plans = schedule.results as (OwnJob["schedule"][number] & { job_id: string })[];
  return {
    today, memos, consents, stays, tests, appointments, currency: link.currency,
    // An option isn't work yet, so it shows its dates without the plans for the day.
    jobs: (jobs.results as (Omit<OwnJob, "days" | "schedule" | "travel" | "reply"> & Answered)[]).map(withReply).map((job): OwnJob => (job.status === "option" ? { ...job, location: "", call_time: "", sheet_notes: "", days: [], schedule: [], travel: [] } : { ...job, days: days.filter((one) => one.job_id === job.id), schedule: plans.filter((p) => p.job_id === job.id).map(({ day, time, what, place }) => ({ day, time, what, place })), travel: trips.filter((trip) => trip.job_id === job.id) })),
    castings: (castings.results as (Omit<OwnCasting, "reply" | "slot_day" | "slot_time" | "slot_place"> & Answered)[]).map(({ slot, ...row }): OwnCasting => {
      const [day = null, starts, place = ""] = slot?.split("|") ?? [];
      const time = day ? timeText(Number(starts)) : "";
      return { ...withReply(row), slot: day && `${shortDay(day)} at ${time}${place && `, ${place}`}`, slot_day: day, slot_time: time, slot_place: place };
    }),
    dates: (dates.results as (Omit<OwnDate, "mine"> & { mine: number })[]).map((date): OwnDate => ({ ...date, mine: date.mine === 1 })),
  };
}

const history = (link: Visit, action: string) =>
  env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?)").bind(newId(), link.org_id, action, link.name, link.model_id, Date.now());

/** Dates a model adds themselves. The people who make bookings are told. */
export async function addOwnDates(link: Visit, d: Omit<ModelDate, "id">) {
  const { today } = link;
  if (d.endsOn < today) throw new Refuse(400, "Those days have passed.");
  const count = await env.DB.prepare("SELECT count(*) AS total FROM model_dates WHERE org_id = ? AND model_id = ? AND by_model = 1 AND ends_on >= ?").bind(link.org_id, link.model_id, today).first<{ total: number }>();
  if ((count?.total ?? 0) >= MOST_DATES) throw new Refuse(409, `You can have up to ${MOST_DATES} sets of dates. Take some off first.`);
  const id = newId();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO model_dates (id, org_id, model_id, kind, starts_on, ends_on, note, by_model) VALUES (?, ?, ?, ?, ?, ?, ?, 1)").bind(id, link.org_id, link.model_id, d.kind, d.startsOn, d.endsOn, d.note),
    history(link, "dates added by the model"),
    notify(link.org_id, { kind: "dates", to: "write", text: `${link.name} added dates when they are ${d.kind === "travel" ? "travelling" : "unavailable"}.`, path: `models/${link.model_id}` }),
  ]);
  return id;
}
export async function removeOwnDates(link: Visit, id: unknown) {
  const where = "id = ? AND org_id = ? AND model_id = ? AND by_model = 1";
  const values = [typeof id === "string" ? id : "", link.org_id, link.model_id];
  if (!(await env.DB.prepare(`SELECT 1 AS found FROM model_dates WHERE ${where}`).bind(...values).first())) throw new Refuse(404, "Only dates you added can be taken off here. Ask your agency about the others.");
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM model_dates WHERE ${where}`).bind(...values),
    history(link, "dates taken off by the model"),
    notify(link.org_id, { kind: "dates", to: "write", text: `${link.name} took some of their dates off.`, path: `models/${link.model_id}` }),
  ]);
}
