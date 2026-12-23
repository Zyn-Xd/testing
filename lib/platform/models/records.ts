import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import type { DatedMeasurements, ModelDate } from "./types";

/* Measurements and dates: the lists kept under one model. */

const MOST_DATES = 200;

/** Saves a full set for a day. Saving the same day again corrects it. */
export async function saveMeasurements(member: Member, id: string, m: DatedMeasurements) {
  const model = await getCore("models", member.org.id, id);
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO model_measurements (model_id, org_id, taken_on, height, chest, waist, hips, inseam, shoe, hair, eyes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, member.org.id, m.takenOn, m.height, m.chest, m.waist, m.hips, m.inseam, m.shoe, m.hair, m.eyes),
    logged(member, "saved measurements for", model.name, id),
  ]);
}

export async function removeMeasurements(member: Member, id: string, takenOn: string) {
  const model = await getCore("models", member.org.id, id);
  const found = await env.DB.prepare("SELECT 1 AS found FROM model_measurements WHERE model_id = ? AND org_id = ? AND taken_on = ?").bind(id, member.org.id, takenOn).first();
  if (!found) throw new Refuse(404, "There are no measurements for that day.");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM model_measurements WHERE model_id = ? AND org_id = ? AND taken_on = ?").bind(id, member.org.id, takenOn),
    logged(member, "deleted measurements for", model.name, id),
  ]);
}

export async function addDates(member: Member, id: string, d: Omit<ModelDate, "id">) {
  const model = await getCore("models", member.org.id, id);
  const count = await env.DB.prepare("SELECT count(*) AS total FROM model_dates WHERE model_id = ? AND org_id = ?").bind(id, member.org.id).first<{ total: number }>();
  if ((count?.total ?? 0) >= MOST_DATES) throw new Refuse(409, `A model can have up to ${MOST_DATES} sets of dates. Delete some old ones first.`);
  const dateId = newId();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO model_dates (id, org_id, model_id, kind, starts_on, ends_on, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(dateId, member.org.id, id, d.kind, d.startsOn, d.endsOn, d.note),
    logged(member, d.kind === "travel" ? "added travel for" : "added unavailable dates for", model.name, id),
  ]);
  return dateId;
}

export async function removeDates(member: Member, id: string, dateId: string) {
  const model = await getCore("models", member.org.id, id);
  const found = await env.DB.prepare("SELECT 1 AS found FROM model_dates WHERE id = ? AND model_id = ? AND org_id = ?").bind(dateId, id, member.org.id).first();
  if (!found) throw new Refuse(404, "Those dates don’t exist.");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM model_dates WHERE id = ? AND model_id = ? AND org_id = ?").bind(dateId, id, member.org.id),
    logged(member, "deleted dates for", model.name, id),
  ]);
}
