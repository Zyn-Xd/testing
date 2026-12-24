import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { addDays, shortDay, todayIn } from "../bookings/days";
import { readTimeText } from "../bookings/input";
import { getCore } from "../core";
import { day, type Input, items, oneOf, text } from "../input";
import { tellModel } from "../me/news";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { type AppointmentKind, appointmentKinds, kindNames, type Result, results, type Taken } from "./clashes";

const MOST_MODELS = 30;
const ROWS = 1_000;
/** The days one page shows. */
export const WEEK = 7;
/** `feedback` is what the client thought, so only people who can change records see it. */
export type Appointment = { id: string; model_id: string; model: string; client_id: string | null; client: string | null; kind: AppointmentKind; day: string; starts: string; ends: string; place: string; meet: string; for_model: string; result: Result; feedback: string };

/** A week of appointments, and the days in it when those models are booked or away. */
export async function listAppointments({ org, role }: Member, from: string, model = "") {
  const last = addDays(from, WEEK - 1);
  const [found, taken] = await Promise.all([
    env.DB.prepare(
      `SELECT a.id, a.model_id, m.name AS model, a.client_id, c.name AS client, a.kind, a.day, a.starts, a.ends, a.place, a.meet, a.for_model, a.result, ${can(role, "write") ? "a.feedback" : "'' AS feedback"}
       FROM appointments a JOIN models m ON m.id = a.model_id LEFT JOIN clients c ON c.id = a.client_id WHERE a.org_id = ?1 AND a.day BETWEEN ?2 AND ?3 AND (?4 = '' OR a.model_id = ?4) ORDER BY a.day, a.starts, m.name, a.id LIMIT ${ROWS}`,
    ).bind(org.id, from, last, model).all<Appointment>(),
    env.DB.prepare(
      `SELECT jm.model_id, j.starts_on AS from_on, coalesce(j.ends_on, j.starts_on) AS until, 'Booked for ' || j.title AS what FROM jobs j JOIN job_models jm ON jm.job_id = j.id WHERE j.org_id = ?1 AND j.status = 'confirmed' AND j.starts_on <= ?3 AND coalesce(j.ends_on, j.starts_on) >= ?2
       UNION ALL SELECT model_id, starts_on, ends_on, CASE kind WHEN 'travel' THEN 'Travelling' ELSE 'Away' END FROM model_dates WHERE org_id = ?1 AND starts_on <= ?3 AND ends_on >= ?2`,
    ).bind(org.id, from, last).all<Taken>(),
  ]);
  return { appointments: found.results, taken: taken.results };
}

async function read(member: Member, input: Input) {
  const [starts, ends] = [readTimeText(input.starts, "The start"), readTimeText(input.ends, "The end")];
  if (!starts) throw new Refuse(400, "Add a time.");
  if (ends && ends <= starts) throw new Refuse(400, "The end is before the start.");
  const client = input.client_id ? await getCore("clients", member.org.id, input.client_id) : null;
  return [client?.id ?? null, oneOf(input.kind, appointmentKinds, "The kind"), day(input.day, "The day"), starts, ends, text(input.place, "The place", 300, false), text(input.meet, "Who to ask for", 120, false), text(input.for_model, "What they should know", 1000, false)] as const;
}
/** One appointment for each model chosen, all at the same time and place. */
export async function addAppointments(member: Member, input: Input) {
  const orgId = member.org.id;
  const values = await read(member, input);
  const starts = values[3];
  const ids = [...new Set(items(input.models ?? [], "models", MOST_MODELS).map((id) => text(id, "A model", 100)))];
  if (!ids.length) throw new Refuse(400, "Choose at least one model.");
  const { results: models } = await env.DB.prepare("SELECT id FROM models WHERE org_id = ? AND status <> 'archived' AND id IN (SELECT value FROM json_each(?))").bind(orgId, JSON.stringify(ids)).all<{ id: string }>();
  if (models.length !== ids.length) throw new Refuse(404, "One of those models doesn’t exist, or is archived.");
  await env.DB.batch([
    ...ids.map((id) => env.DB.prepare("INSERT INTO appointments (id, org_id, model_id, client_id, kind, day, starts, ends, place, meet, for_model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(newId(), orgId, id, ...values, Date.now())),
    ...ids.map((id) => tellModel(orgId, id, `${kindNames[values[1]]} on ${shortDay(values[2] as string)} at ${starts}`, "work")),
    logged(member, ids.length === 1 ? "added an appointment" : `added appointments for ${ids.length} models`, kindNames[values[1]]),
  ]);
  return ids.length;
}
async function need(member: Member, id: string) {
  const found = await env.DB.prepare("SELECT a.id, a.model_id, a.kind, a.day, a.starts, a.place, m.name FROM appointments a JOIN models m ON m.id = a.model_id WHERE a.id = ? AND a.org_id = ?").bind(id, member.org.id).first<{ id: string; model_id: string; kind: AppointmentKind; day: string; starts: string; place: string; name: string }>();
  if (!found) throw new Refuse(404, "That appointment doesn’t exist.");
  return found;
}
export async function saveAppointment(member: Member, id: string, input: Input) {
  const found = await need(member, id);
  const values = await read(member, input);
  const [, kind, on, starts, , place] = values;
  const moved = on !== found.day || starts !== found.starts || place !== found.place;
  await env.DB.batch([
    env.DB.prepare("UPDATE appointments SET client_id = ?, kind = ?, day = ?, starts = ?, ends = ?, place = ?, meet = ?, for_model = ?, result = ?, feedback = ? WHERE id = ? AND org_id = ?")
      .bind(...values, oneOf(input.result ?? "", results, "How it went"), text(input.feedback, "What they said", 1000, false), id, member.org.id),
    ...(moved && (on as string) >= todayIn(member.org.timezone) ? [tellModel(member.org.id, found.model_id, `Changed: ${kindNames[kind]} is now ${shortDay(on as string)} at ${starts}${place ? `, ${place}` : ""}`, "work")] : []),
    logged(member, "changed an appointment for", found.name, found.model_id),
  ]);
}
export async function deleteAppointment(member: Member, id: string) {
  const found = await need(member, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM appointments WHERE id = ? AND org_id = ?").bind(id, member.org.id), ...(found.day >= todayIn(member.org.timezone) ? [tellModel(member.org.id, found.model_id, `Cancelled: ${kindNames[found.kind]} on ${shortDay(found.day)} at ${found.starts}`, "work")] : []), logged(member, "deleted an appointment for", found.name, found.model_id)]);
}

export type OwnAppointment = Pick<Appointment, "id" | "kind" | "client" | "day" | "starts" | "ends" | "place" | "meet" | "for_model">;
/** What a model still has to go to, for their own page. */
export const ownAppointments = async (orgId: string, modelId: string, today: string) =>
  (await env.DB.prepare("SELECT a.id, a.kind, c.name AS client, a.day, a.starts, a.ends, a.place, a.meet, a.for_model FROM appointments a LEFT JOIN clients c ON c.id = a.client_id WHERE a.org_id = ? AND a.model_id = ? AND a.day >= ? AND a.result = '' ORDER BY a.day, a.starts LIMIT 60").bind(orgId, modelId, today).all<OwnAppointment>()).results;
