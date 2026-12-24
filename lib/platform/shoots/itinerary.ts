import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { loadSheet } from "../bookings/queries";
import type { Visit } from "../me/visit";
import type { Outline, Trip } from "./itinerary-lines";

export type Itinerary = Outline & { client: string | null; notes: string; contacts: { name: string; role: string; phone: string; email: string }[]; pack: string[] };

/** One confirmed job of theirs: what the call sheet may show, and their own travel. Who else is on it, and what others travel with, stays with the agency. */
export async function loadItinerary({ org_id, model_id }: Visit, jobId: string): Promise<Itinerary> {
  const theirs = await env.DB.prepare("SELECT j.id FROM jobs j JOIN job_models jm ON jm.job_id = j.id AND jm.org_id = j.org_id WHERE j.id = ? AND j.org_id = ? AND jm.model_id = ? AND j.status IN ('confirmed', 'done') AND j.starts_on IS NOT NULL").bind(jobId, org_id, model_id).first<{ id: string }>();
  if (!theirs) throw new Refuse(404, "That job isn’t one of yours, or it isn’t confirmed.");
  const [sheet, travel] = await Promise.all([
    loadSheet(org_id, theirs.id),
    env.DB.prepare(
      "SELECT kind, what, starts_on, starts_at, ends_on, ends_at, place_from, place_to, reference FROM booking_travel WHERE job_id = ? AND org_id = ? AND (model_id IS NULL OR model_id = ?) ORDER BY starts_on, starts_at, rowid LIMIT 60",
    ).bind(theirs.id, org_id, model_id).all<Trip>(),
  ]);
  return {
    id: sheet.id, title: sheet.title, starts_on: sheet.starts_on!, ends_on: sheet.ends_on ?? sheet.starts_on!, call_time: sheet.call_time, location: sheet.location, client: sheet.client, notes: sheet.sheet_notes,
    days: sheet.days, schedule: sheet.schedule, contacts: sheet.contacts, pack: sheet.items.filter(({ kind }) => kind === "packing").map(({ label }) => label), travel: travel.results,
  };
}
