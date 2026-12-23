import { env } from "../../server/env";
import { can } from "../permissions";
import type { RosterDates, RosterJob } from "./roster";
import type { Member } from "../types";

/** Dates a model can't work that touch a booking's days. The reason is only there for people who can change records. */
export type Away = { model_id: string; name: string; starts_on: string; ends_on: string; note: string | null };
export type Busy = { away: Away[]; booked: string[] };

/** Everyone who can't work on these days: away, or confirmed on another booking. */
export async function busyOn({ org, role }: Member, jobId: string, starts: string, ends: string): Promise<Busy> {
  const [away, booked] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(
      `SELECT m.id AS model_id, m.name, d.starts_on, d.ends_on${can(role, "write") ? ", d.note" : ", NULL AS note"} FROM model_dates d JOIN models m ON m.id = d.model_id AND m.org_id = d.org_id
       WHERE d.org_id = ? AND d.kind = 'unavailable' AND d.starts_on <= ? AND d.ends_on >= ? AND m.status <> 'archived' ORDER BY m.name, d.starts_on LIMIT 1000`,
    ).bind(org.id, ends, starts),
    env.DB.prepare(
      `SELECT DISTINCT jm.model_id FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id
       WHERE jm.org_id = ? AND j.id <> ? AND j.status IN ('confirmed', 'done') AND j.starts_on <= ? AND coalesce(j.ends_on, j.starts_on) >= ?`,
    ).bind(org.id, jobId, ends, starts),
  ]);
  return { away: away.results as Away[], booked: (booked.results as { model_id: string }[]).map((row) => row.model_id) };
}

/** Active models and what they have on between two days. The reasons for being away are left out. */
export async function rosterBetween(orgId: string, first: string, last: string, tag: string, branch = "") {
  const [models, jobs, dates] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare("SELECT id, name FROM models m WHERE org_id = ?1 AND status = 'active' AND (?2 = '' OR EXISTS (SELECT 1 FROM model_labels l WHERE l.model_id = m.id AND l.org_id = m.org_id AND l.kind = 'tag' AND l.label = ?2)) AND (?3 = '' OR m.branch_id = ?3) ORDER BY name, id").bind(orgId, tag, branch),
    env.DB.prepare(
      `SELECT j.id, jm.model_id, j.title, j.status, j.starts_on, coalesce(j.ends_on, j.starts_on) AS ends_on FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id
       WHERE jm.org_id = ? AND j.status IN ('option', 'confirmed', 'done') AND j.starts_on <= ? AND coalesce(j.ends_on, j.starts_on) >= ? ORDER BY j.starts_on, j.title`,
    ).bind(orgId, last, first),
    env.DB.prepare("SELECT model_id, kind, starts_on, ends_on FROM model_dates WHERE org_id = ? AND starts_on <= ? AND ends_on >= ?").bind(orgId, last, first),
  ]);
  return { models: models.results as { id: string; name: string }[], jobs: jobs.results as RosterJob[], dates: dates.results as RosterDates[] };
}
export const rosterTags = async (orgId: string) =>
  (await env.DB.prepare("SELECT DISTINCT label FROM model_labels WHERE org_id = ? AND kind = 'tag' ORDER BY label").bind(orgId).all<{ label: string }>()).results.map((row) => row.label);
