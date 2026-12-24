import { env } from "../../server/env";
import { loadSheet } from "../bookings/queries";
import type { Sheet } from "../bookings/types";
import type { JobStatus } from "../types";
import type { ClientVisit } from "./visit";

/* A client's bookings. An enquiry is still the agency's own note, so it isn't here. A cancelled one is, if it had got further than that. */

const THEIRS = `j.org_id = ?1 AND j.client_id = ?2 AND (j.status IN ('option', 'confirmed', 'done') OR (j.status = 'cancelled' AND EXISTS (SELECT 1 FROM booking_history h WHERE h.job_id = j.id AND h.action IN ('Moved to option', 'Moved to confirmed'))))`;
export type ClientBooking = { id: string; title: string; status: JobStatus; starts_on: string | null; ends_on: string | null; location: string; models: string | null; option_until: string | null };
const ROWS = 200;

/** Ones still to come with the nearest first, or earlier ones with the latest first. */
export async function clientBookings({ org_id, client_id, today }: ClientVisit, when: "next" | "past", most = ROWS) {
  const last = "coalesce(j.ends_on, j.starts_on)";
  return (await env.DB.prepare(
    `SELECT j.id, j.title, j.status, j.starts_on, j.ends_on, coalesce(d.location, '') AS location, d.option_until,
       (SELECT group_concat(name, ', ') FROM (SELECT m.name FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.job_id = j.id ORDER BY m.name)) AS models
     FROM jobs j LEFT JOIN booking_details d ON d.job_id = j.id WHERE ${THEIRS} AND ${when === "next" ? `(${last} IS NULL OR ${last} >= ?3)` : `${last} < ?3`} ORDER BY ${when === "next" ? "j.starts_on IS NULL, j.starts_on" : "j.starts_on DESC"}, j.id LIMIT ?4`,
  ).bind(org_id, client_id, today, most).all<ClientBooking>()).results;
}

/** One booking as the client may see it. Travel, packing lists and notes for models are left out: the agency shares a full call sheet when it wants to. */
export async function clientBooking({ org_id, client_id }: ClientVisit, id: string): Promise<(Sheet & { option_until: string | null }) | null> {
  const row = await env.DB.prepare(`SELECT j.id, d.option_until FROM jobs j LEFT JOIN booking_details d ON d.job_id = j.id WHERE ${THEIRS} AND j.id = ?3`).bind(org_id, client_id, id).first<{ id: string; option_until: string | null }>();
  return row && { ...(await loadSheet(org_id, row.id)), travel: [], items: [], sheet_notes: "", option_until: row.option_until };
}
