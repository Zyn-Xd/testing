import { env } from "../../server/env";
import type { Visit } from "./visit";

export type PastJob = { id: string; title: string; client: string | null; starts_on: string; ends_on: string; days: number };
/** One year of a model's own finished work, and which years there are. */
export async function pastJobs({ org_id, model_id, today }: Visit, asked: unknown) {
  const over = `FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id
    WHERE jm.org_id = ?1 AND jm.model_id = ?2 AND j.status IN ('confirmed', 'done') AND coalesce(j.ends_on, j.starts_on) < ?3`;
  const years = (await env.DB.prepare(`SELECT DISTINCT substr(j.starts_on, 1, 4) AS year ${over} ORDER BY year DESC LIMIT 50`).bind(org_id, model_id, today).all<{ year: string }>()).results.map((row) => row.year);
  const year = years.find((y) => y === asked) ?? years[0] ?? today.slice(0, 4);
  const jobs = (await env.DB.prepare(`SELECT j.id, j.title, c.name AS client, j.starts_on, coalesce(j.ends_on, j.starts_on) AS ends_on, CAST(julianday(coalesce(j.ends_on, j.starts_on)) - julianday(j.starts_on) AS INTEGER) + 1 AS days ${over} AND substr(j.starts_on, 1, 4) = ?4 ORDER BY j.starts_on DESC, j.id LIMIT 500`).bind(org_id, model_id, today, year).all<PastJob>()).results;
  return { years, year, jobs };
}
