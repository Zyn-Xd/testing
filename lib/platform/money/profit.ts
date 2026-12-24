import { env } from "../../server/env";
import { getCore } from "../core";
import type { JobStatus } from "../types";
import { PAGE } from "./documents";

/*
 * What a booking leaves for the agency. Everything is before tax. An invoice belongs to a booking when it was made from it or names it.
 * Only the workspace's own currency is added up. Others are counted in `other`, so the page can say they're missing.
 */

export type Profit = { id: string; title: string; status: JobStatus; starts_on: string | null; client: string | null; invoiced: number; shares: number; fees: number; mothers: number; spent: number; other: number; drafts: number };
/** Invoiced, less what models and mother agencies get, less what was spent. */
export const leftFrom = ({ invoiced, shares, mothers, spent }: Pick<Profit, "invoiced" | "shares" | "mothers" | "spent">) => invoiced - shares - mothers - spent;

// ?1 is the workspace and ?2 its currency. An invoice made from a booking could later name another, so where it came from decides.
// The plus sign keeps the database from reading every document in the workspace for each booking.
const OF_JOB = "+d.org_id = j.org_id AND +d.kind = 'invoice' AND (d.from_job_id = j.id OR (d.job_id = j.id AND d.from_job_id IS NULL))";
const DOCS = `SELECT d.id FROM money_documents d WHERE ${OF_JOB} AND d.state = 'issued' AND d.currency = ?2`;
const columns = `j.id, j.title, j.status, j.starts_on, c.name AS client,
  coalesce((SELECT sum(d.net) FROM money_documents d WHERE ${OF_JOB} AND d.state = 'issued' AND d.currency = ?2), 0)
    - coalesce((SELECT sum(n.net) FROM money_documents n WHERE +n.state = 'issued' AND n.credits_id IN (${DOCS})), 0) AS invoiced,
  coalesce((SELECT sum(e.share) FROM money_earnings e WHERE e.document_id IN (${DOCS})), 0) AS shares,
  coalesce((SELECT sum(e.fee) FROM money_earnings e WHERE e.document_id IN (${DOCS})), 0) AS fees,
  coalesce((SELECT sum(m.due) FROM mother_earnings m WHERE m.document_id IN (${DOCS})), 0) AS mothers,
  coalesce((SELECT sum(x.amount) FROM money_expenses x WHERE x.org_id = j.org_id AND x.job_id = j.id), 0) AS spent,
  (SELECT count(*) FROM money_documents d WHERE ${OF_JOB} AND d.state = 'issued' AND d.currency <> ?2) AS other,
  (SELECT count(*) FROM money_documents d WHERE ${OF_JOB} AND d.state = 'draft') AS drafts`;
const FROM = "FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id";

type Place = { id: string; currency: string };
/** Bookings with an issued invoice or an expense, the latest first. `year` is empty for all. */
export async function listProfit(org: Place, year: string, page: number) {
  const { results } = await env.DB.prepare(
    `SELECT ${columns} ${FROM} WHERE j.org_id = ?1 AND (?3 = '' OR substr(j.starts_on, 1, 4) = ?3)
       AND (EXISTS (SELECT 1 FROM money_documents d WHERE ${OF_JOB} AND d.state = 'issued') OR EXISTS (SELECT 1 FROM money_expenses x WHERE x.org_id = j.org_id AND x.job_id = j.id))
     ORDER BY j.starts_on DESC, j.id LIMIT ?4 OFFSET ?5`,
  ).bind(org.id, org.currency, year, PAGE + 1, (page - 1) * PAGE).all<Profit>();
  return { rows: results.slice(0, PAGE), more: results.length > PAGE };
}

const ROWS = 200;
export async function jobProfit(org: Place, jobId: string) {
  const job = await getCore("jobs", org.id, jobId);
  const [sums, invoices, people, expenses] = await env.DB.batch<unknown>([
    env.DB.prepare(`SELECT ${columns} ${FROM} WHERE j.org_id = ?1 AND j.id = ?3`).bind(org.id, org.currency, job.id),
    env.DB.prepare(
      `SELECT d.id, d.number, d.state, d.currency, d.net - coalesce((SELECT sum(n.net) FROM money_documents n WHERE n.credits_id = d.id AND n.state = 'issued'), 0) AS net
       FROM money_documents d JOIN jobs j ON j.id = ?2 WHERE ${OF_JOB} AND d.org_id = ?1 AND d.state IN ('issued', 'draft') ORDER BY d.number IS NULL, d.number LIMIT ${ROWS}`,
    ).bind(org.id, job.id),
    env.DB.prepare(`SELECT e.model_id AS id, m.name, sum(e.net) AS net, sum(e.fee) AS fee, sum(e.share) AS share FROM money_earnings e JOIN models m ON m.id = e.model_id JOIN jobs j ON j.id = ?3 WHERE j.org_id = ?1 AND e.document_id IN (${DOCS}) GROUP BY e.model_id, m.name ORDER BY m.name LIMIT ${ROWS}`).bind(org.id, org.currency, job.id),
    env.DB.prepare(`SELECT id, spent_on, description, category, amount, rebill FROM money_expenses WHERE org_id = ? AND job_id = ? ORDER BY spent_on, id LIMIT ${ROWS}`).bind(org.id, job.id),
  ]);
  return {
    sums: sums.results[0] as Profit,
    invoices: invoices.results as { id: string; number: number | null; state: "issued" | "draft"; currency: string; net: number }[],
    people: people.results as { id: string; name: string; net: number; fee: number; share: number }[],
    expenses: expenses.results as { id: string; spent_on: string; description: string; category: string; amount: number; rebill: number }[],
  };
}
