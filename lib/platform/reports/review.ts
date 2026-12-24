import { env } from "../../server/env";
import { todayIn } from "../bookings/days";
import { type Report, yearReport } from "../reports";
import type { Member } from "../types";
import { yearBefore } from "./pace";

/* A year beside the one before it. The yearly report is the only place that says what a booking, a day or an amount is; this adds what it doesn't have. */

const facts = {
  bookings: "Confirmed bookings", days: "Model days", invoiced: "Invoiced before tax", commission: "Your commission",
  clients: "Clients who booked", firsts: "Clients booking for the first time", models: "Models who worked", faces: "New faces", castings: "Castings",
} as const;
export type Fact = keyof typeof facts;
type Sums = Record<Fact, number>;
export type Compared = { key: Fact; name: string; money: boolean; now: number; before: number; /** Null when there was nothing to compare with. */ percent: number | null };
export type Review = {
  report: Report; before: Report; compared: Compared[];
  /** Set while the year isn't over: both years are then counted to this day. */
  until: string | null; untilBefore: string;
  best: Report["months"][number] | null;
  /** Clients who booked the year before and haven't this year. Only for a year that is over. */
  quiet: { id: string; name: string; bookings: number }[];
};

/** Both spans at once. Bookings count by the days they touch, as they do in the yearly report. */
async function sums(orgId: string, from: string, to: string): Promise<Sums> {
  const touched = "j.org_id = ?1 AND j.status IN ('confirmed', 'done') AND j.starts_on <= ?3 AND coalesce(j.ends_on, j.starts_on) >= ?2";
  const inside = (table: string) => `${table}.org_id = ?1 AND date(${table}.created_at / 1000, 'unixepoch') BETWEEN ?2 AND ?3`;
  return (await env.DB.prepare(
    `WITH work AS (SELECT j.id, j.client_id, j.org_id, CAST(julianday(min(coalesce(j.ends_on, j.starts_on), ?3)) - julianday(max(j.starts_on, ?2)) AS INTEGER) + 1 AS days FROM jobs j WHERE ${touched}),
       people AS (SELECT w.days, m.model_id FROM work w JOIN job_models m ON m.job_id = w.id AND m.org_id = w.org_id)
     SELECT (SELECT count(*) FROM work) AS bookings, (SELECT coalesce(sum(days), 0) FROM people) AS days, (SELECT count(DISTINCT model_id) FROM people) AS models,
       (SELECT count(DISTINCT client_id) FROM work) AS clients,
       (SELECT count(DISTINCT client_id) FROM work w WHERE client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jobs e WHERE e.client_id = w.client_id AND e.org_id = ?1 AND e.status IN ('confirmed', 'done') AND e.starts_on < ?2)) AS firsts,
       (SELECT coalesce(sum(CASE kind WHEN 'credit' THEN -net ELSE net END), 0) FROM money_documents WHERE org_id = ?1 AND kind IN ('invoice', 'credit') AND state = 'issued' AND issued_on BETWEEN ?2 AND ?3) AS invoiced,
       (SELECT coalesce(sum(fee), 0) FROM money_earnings WHERE org_id = ?1 AND issued_on BETWEEN ?2 AND ?3) AS commission,
       (SELECT count(*) FROM models m WHERE ${inside("m")}) AS faces, (SELECT count(*) FROM castings k WHERE ${inside("k")}) AS castings`,
  ).bind(orgId, from, to).first<Sums>())!;
}

export async function yearReview(member: Member, year: number): Promise<Review> {
  const { org } = member;
  const today = todayIn(org.timezone);
  const until = today < `${year}-12-31` ? today : null;
  const end = until ?? `${year}-12-31`;
  const untilBefore = yearBefore(end);
  const [report, before, now, then, quiet] = await Promise.all([
    yearReport(member, year), yearReport(member, year - 1), sums(org.id, `${year}-01-01`, end), sums(org.id, `${year - 1}-01-01`, untilBefore),
    until ? { results: [] } : env.DB.prepare(
      `SELECT c.id, c.name, count(*) AS bookings FROM jobs j JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id WHERE j.org_id = ?1 AND c.status = 'active' AND j.status IN ('confirmed', 'done') AND j.starts_on BETWEEN ?2 AND ?3
       AND NOT EXISTS (SELECT 1 FROM jobs n WHERE n.client_id = c.id AND n.org_id = ?1 AND n.status IN ('confirmed', 'done') AND n.starts_on > ?3) GROUP BY c.id, c.name ORDER BY bookings DESC, c.name LIMIT 10`,
    ).bind(org.id, `${year - 1}-01-01`, `${year - 1}-12-31`).all<Review["quiet"][number]>(),
  ]);
  // Work already booked for later isn't something to look back on.
  const best = report.months.filter(({ month }) => month <= end).reduce((top, month) => (month.invoiced > top.invoiced || (month.invoiced === top.invoiced && month.days > top.days) ? month : top));
  return {
    report, before, until, untilBefore, quiet: quiet.results, best: best.invoiced > 0 || best.days > 0 ? best : null,
    compared: (Object.keys(facts) as Fact[]).map((key) => ({ key, name: facts[key], money: key === "invoiced" || key === "commission", now: now[key], before: then[key], percent: then[key] > 0 ? Math.round(((now[key] - then[key]) / then[key]) * 100) : null })),
  };
}
