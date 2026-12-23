import { env } from "../../server/env";
import { can } from "../permissions";
import type { Member } from "../types";
import { todayIn } from "./rules";
import type { ModelDate } from "./types";

const MOST = 100;
export type PastWork = { id: string; title: string; client: string | null; startsOn: string; endsOn: string; done: number };

/** A model's work and dates that are over, newest first. No fees: those are in the money reports, for people who may see them. */
export async function modelPast({ org, role }: Member, modelId: string) {
  const [work, dates] = await env.DB.batch<unknown>([
    env.DB.prepare(
      `SELECT j.id, j.title, c.name AS client, j.starts_on AS startsOn, coalesce(j.ends_on, j.starts_on) AS endsOn, j.status = 'done' AS done FROM job_models jm
       JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id
       WHERE jm.model_id = ? AND jm.org_id = ? AND j.status IN ('confirmed', 'done') AND coalesce(j.ends_on, j.starts_on) < ? ORDER BY j.starts_on DESC, j.id LIMIT ${MOST}`,
    ).bind(modelId, org.id, todayIn(org.timezone)),
    env.DB.prepare(`SELECT id, kind, starts_on AS startsOn, ends_on AS endsOn, note FROM model_dates WHERE model_id = ? AND org_id = ? AND ends_on < ? ORDER BY starts_on DESC, id LIMIT ${MOST}`).bind(modelId, org.id, todayIn(org.timezone)),
  ]);
  return {
    work: work.results as PastWork[],
    // The same rule as for dates to come: a reason can be a private matter.
    dates: (dates.results as ModelDate[]).map((d) => (can(role, "write") || d.kind === "travel" ? d : { ...d, note: null })),
    most: MOST,
  };
}
