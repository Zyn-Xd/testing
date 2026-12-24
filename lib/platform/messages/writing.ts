import { dayName } from "../../format";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { columnOn } from "../bookings/day-times";
import { datesText, todayIn } from "../bookings/days";
import { adultIfBornBy } from "../models/rules";
import type { Member } from "../types";
import { firstName, type Gaps, type Subject } from "./words";

/** Someone a message can go to. Under-18s are marked, because their parent or guardian should be written to. */
export type Recipient = { key: string; name: string; email: string; who: string; minor: boolean };
export type Writing = { about: Subject; id: string; title: string; back: string; gaps: Gaps; people: (Recipient & { gaps: Gaps })[]; client_id: string | null };

type Found = { title: string; client_id: string | null; client: string | null; starts_on: string | null; ends_on: string | null; call_time: string; location: string };
type Row = Omit<Recipient, "minor"> & { minor: number };

const clientPeople = (id: string) => `SELECT 'client:' || c.id AS key, c.name, c.email, 'Client' AS who, 0 AS minor, 1 AS place FROM clients c WHERE c.org_id = ?1 AND c.id = ${id} AND c.email <> ''
  UNION ALL SELECT 'contact:' || p.id, p.name, p.email, 'Client contact', 0, 2 FROM client_contacts p WHERE p.org_id = ?1 AND p.client_id = ${id} AND p.email <> ''`;
const minor = "coalesce(d.born_on > ?3, 0)";

/** The record a message is about, who it can go to, and what its gaps mean. Fees are never offered. */
export async function writingAbout({ org, user }: Member, about: Subject, id: string): Promise<Writing> {
  const today = todayIn(org.timezone);
  const main = {
    job: `SELECT j.title, j.client_id, c.name AS client, j.starts_on, j.ends_on, ${columnOn("call_time", "j.starts_on")} AS call_time, ${columnOn("location", "j.starts_on")} AS location FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id WHERE j.org_id = ? AND j.id = ?`,
    model: "SELECT name AS title, NULL AS client_id, NULL AS client, NULL AS starts_on, NULL AS ends_on, '' AS call_time, '' AS location FROM models WHERE org_id = ? AND id = ?",
    client: "SELECT name AS title, id AS client_id, NULL AS client, NULL AS starts_on, NULL AS ends_on, '' AS call_time, '' AS location FROM clients WHERE org_id = ? AND id = ?",
  }[about];
  const people = {
    job: `SELECT 'model:' || m.id AS key, m.name, m.email, 'Model' AS who, ${minor} AS minor, 0 AS place FROM job_models jm JOIN models m ON m.id = jm.model_id LEFT JOIN model_details d ON d.model_id = m.id WHERE jm.org_id = ?1 AND jm.job_id = ?2 AND m.email <> ''
      UNION ALL SELECT 'day:' || b.id, b.name, b.email, coalesce(nullif(b.role, ''), 'Contact on the day'), 0, 3 FROM booking_contacts b WHERE b.org_id = ?1 AND b.job_id = ?2 AND b.email <> '' UNION ALL ${clientPeople("(SELECT client_id FROM jobs WHERE id = ?2 AND org_id = ?1)")}`,
    model: `SELECT 'model:' || m.id AS key, m.name, m.email, 'Model' AS who, ${minor} AS minor, 0 AS place FROM models m LEFT JOIN model_details d ON d.model_id = m.id WHERE m.org_id = ?1 AND m.id = ?2 AND m.email <> ''`,
    client: clientPeople("?2"),
  }[about];
  const [record, rows, names] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(main).bind(org.id, id),
    env.DB.prepare(`WITH given AS (SELECT ?1, ?2, ?3) SELECT * FROM (${people}) ORDER BY place, name LIMIT 100`).bind(org.id, id, adultIfBornBy(today)),
    env.DB.prepare("SELECT m.name FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.org_id = ? AND jm.job_id = ? ORDER BY m.name").bind(org.id, id),
  ]);
  const found = record.results[0] as Found | undefined;
  if (!found) throw new Refuse(404, "There is nothing here to write about.");
  const models = (names.results as { name: string }[]).map((row) => row.name);
  const gaps: Gaps = {
    agency: org.name, "my name": user.name, today: dayName(today),
    ...(about === "job" && { booking: found.title, dates: found.starts_on ? datesText(found.starts_on, found.ends_on) : "", "call time": found.call_time, place: found.location, client: found.client ?? "", models: new Intl.ListFormat("en-GB").format(models) }),
  };
  return {
    about, id, title: found.title, back: `${{ job: "bookings", model: "models", client: "clients" }[about]}/${id}`, gaps, client_id: found.client_id,
    people: (rows.results as (Row & { place: number })[]).map(({ place: _, minor: young, ...row }) => ({ ...row, minor: young === 1, gaps: { name: row.name, "first name": firstName(row.name) } })),
  };
}
