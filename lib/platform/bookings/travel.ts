import { env } from "@/lib/server/env";
import type { SheetTravel, Travel } from "./travel-words";

const order = "ORDER BY t.starts_on, t.starts_at, t.rowid";
const columns = "t.kind, t.what, t.starts_on, t.starts_at, t.ends_on, t.ends_at, t.place_from, t.place_to";

export const travelOf = async (orgId: string, jobId: string) =>
  (await env.DB.prepare(`SELECT t.model_id, ${columns}, t.reference FROM booking_travel t WHERE t.job_id = ? AND t.org_id = ? ${order}`).bind(jobId, orgId).all<Travel>()).results;
/** For the call sheet. References are never read for it. */
export const sheetTravel = async (orgId: string, jobId: string) =>
  (await env.DB.prepare(`SELECT ${columns}, m.name AS who FROM booking_travel t LEFT JOIN models m ON m.id = t.model_id WHERE t.job_id = ? AND t.org_id = ? ${order}`).bind(jobId, orgId).all<SheetTravel>()).results;
/** One model's own journeys and everyone's shared ones, on confirmed work that isn't over. */
export const ownTravel = async (orgId: string, modelId: string, today: string) =>
  (await env.DB.prepare(
    `SELECT t.job_id, t.model_id, ${columns}, t.reference FROM booking_travel t JOIN jobs j ON j.id = t.job_id AND j.org_id = t.org_id JOIN job_models jm ON jm.job_id = j.id AND jm.model_id = ?2
     WHERE t.org_id = ?1 AND j.status = 'confirmed' AND coalesce(j.ends_on, j.starts_on) >= ?3 AND (t.model_id IS NULL OR t.model_id = ?2) ${order} LIMIT 500`,
  ).bind(orgId, modelId, today).all<Travel & { job_id: string }>()).results;

/** When a model comes off a booking, so do the journeys booked for them. */
export const dropTravel = (orgId: string, jobId: string, modelId: string) => env.DB.prepare("DELETE FROM booking_travel WHERE job_id = ? AND org_id = ? AND model_id = ?").bind(jobId, orgId, modelId);
