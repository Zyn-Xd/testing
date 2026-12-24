import { addMonths, isoDay, monthOf } from "../format";
import { env } from "../server/env";
import { Refuse } from "../server/http";
import { todayIn } from "./bookings/days";
import { writeCsv } from "./clients/csv";
import { habitNames } from "./habits";
import { clientHabits, modelResults, monthsAhead } from "./insights";
import type { Member } from "./types";

const MOST = 500;

export type MonthLine = { month: string; bookings: number; days: number; invoiced: number; commission: number };
export type ClientLine = { id: string | null; name: string; bookings: number; invoiced: number };
export type ModelLine = { id: string; name: string; bookings: number; days: number; earned: number; commission: number; share: number };
export type Outcomes = { asked: number; won: number; lost: number; open: number };
/** Castings added in the year, everyone put forward for them, and the people who asked to join from the website. */
export type Finding = { castings: number; put_forward: number; chosen: number; applied: number; accepted: number };
export type Report = { finding: Finding; mothers: number; year: number; months: MonthLine[]; clients: ClientLine[]; models: ModelLine[]; outcomes: Outcomes };

/** The years a report can cover: this one and the nine before. Anything else means this year. */
export function reportYears(member: Member, asked?: unknown) {
  const now = Number(todayIn(member.org.timezone).slice(0, 4));
  const years = Array.from({ length: 10 }, (_, i) => now - i);
  return { years, year: years.find((year) => String(year) === asked) ?? now };
}

/**
 * One calendar year. Bookings count when they are confirmed or done, in the month they start. Days are days on a job, cut to the year.
 * Money comes from issued invoices, before tax, with credit notes taken off: a client's from the document, a model's from their lines.
 */
export async function yearReport({ org }: Member, year: number): Promise<Report> {
  const [from, to] = [`${year}-01-01`, `${year}-12-31`];
  const worked = "j.status IN ('confirmed', 'done') AND j.starts_on <= ?3 AND coalesce(j.ends_on, j.starts_on) >= ?2";
  const days = "CAST(julianday(min(coalesce(j.ends_on, j.starts_on), ?3)) - julianday(max(j.starts_on, ?2)) AS INTEGER) + 1";
  const signed = "CASE d.kind WHEN 'credit' THEN -d.net ELSE d.net END";
  const issued = "d.org_id = ?1 AND d.kind IN ('invoice', 'credit') AND d.state = 'issued' AND d.issued_on BETWEEN ?2 AND ?3";
  const [months, clients, models, outcomes, finding, mothers] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(
      `SELECT month, sum(bookings) AS bookings, sum(days) AS days, sum(invoiced) AS invoiced, sum(commission) AS commission FROM (
        SELECT substr(max(j.starts_on, ?2), 1, 7) AS month, 1 AS bookings, (${days}) * (SELECT count(*) FROM job_models w WHERE w.job_id = j.id AND w.org_id = j.org_id) AS days, 0 AS invoiced, 0 AS commission FROM jobs j WHERE j.org_id = ?1 AND ${worked}
        UNION ALL SELECT substr(d.issued_on, 1, 7), 0, 0, ${signed}, 0 FROM money_documents d WHERE ${issued}
        UNION ALL SELECT substr(e.issued_on, 1, 7), 0, 0, 0, e.fee FROM money_earnings e WHERE e.org_id = ?1 AND e.issued_on BETWEEN ?2 AND ?3
      ) GROUP BY month`,
    ).bind(org.id, from, to),
    env.DB.prepare(
      `SELECT id, name, sum(bookings) AS bookings, sum(invoiced) AS invoiced FROM (
        SELECT c.id AS id, c.name AS name, 1 AS bookings, 0 AS invoiced FROM jobs j JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id WHERE j.org_id = ?1 AND ${worked}
        UNION ALL SELECT c.id, coalesce(c.name, d.bill_name), 0, ${signed} FROM money_documents d LEFT JOIN client_merges g ON g.from_id = d.client_id AND g.org_id = d.org_id LEFT JOIN clients c ON c.id = coalesce(g.into_id, d.client_id) AND c.org_id = d.org_id WHERE ${issued}
      ) GROUP BY coalesce(id, name) ORDER BY invoiced DESC, bookings DESC, name LIMIT ${MOST}`,
    ).bind(org.id, from, to),
    env.DB.prepare(
      `SELECT m.id AS id, m.name AS name, sum(bookings) AS bookings, sum(days) AS days, sum(earned) AS earned, sum(commission) AS commission, sum(share) AS share FROM (
        SELECT jm.model_id AS model, 1 AS bookings, ${days} AS days, 0 AS earned, 0 AS commission, 0 AS share FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id WHERE jm.org_id = ?1 AND ${worked}
        UNION ALL SELECT e.model_id, 0, 0, e.net, e.fee, e.share FROM money_earnings e WHERE e.org_id = ?1 AND e.issued_on BETWEEN ?2 AND ?3
      ) JOIN models m ON m.id = model AND m.org_id = ?1 GROUP BY m.id, m.name ORDER BY days DESC, earned DESC, name LIMIT ${MOST}`,
    ).bind(org.id, from, to),
    env.DB.prepare(
      `SELECT count(*) AS asked, coalesce(sum(status IN ('confirmed', 'done')), 0) AS won, coalesce(sum(status = 'cancelled'), 0) AS lost, coalesce(sum(status IN ('enquiry', 'option')), 0) AS open
       FROM jobs WHERE org_id = ?1 AND date(created_at / 1000, 'unixepoch') BETWEEN ?2 AND ?3`,
    ).bind(org.id, from, to),
    env.DB.prepare(
      `WITH own AS (SELECT id FROM castings WHERE org_id = ?1 AND date(created_at / 1000, 'unixepoch') BETWEEN ?2 AND ?3), forward AS (SELECT stage FROM casting_people WHERE org_id = ?1 AND casting_id IN (SELECT id FROM own)),
        asked AS (SELECT status FROM applications WHERE org_id = ?1 AND date(created_at / 1000, 'unixepoch') BETWEEN ?2 AND ?3)
       SELECT (SELECT count(*) FROM own) AS castings, (SELECT count(*) FROM forward) AS put_forward, (SELECT count(*) FROM forward WHERE stage = 'chosen') AS chosen, (SELECT count(*) FROM asked) AS applied, (SELECT count(*) FROM asked WHERE status = 'accepted') AS accepted`,
    ).bind(org.id, from, to),
    env.DB.prepare("SELECT coalesce(sum(due), 0) AS due FROM mother_earnings WHERE org_id = ?1 AND issued_on BETWEEN ?2 AND ?3").bind(org.id, from, to),
  ]);
  const found = months.results as MonthLine[];
  return {
    year,
    months: Array.from({ length: 12 }, (_, i) => {
      const at = addMonths(monthOf(from), i);
      const month = isoDay(at.year, at.month, 1).slice(0, 7);
      return found.find((line) => line.month === month) ?? { month, bookings: 0, days: 0, invoiced: 0, commission: 0 };
    }),
    clients: clients.results as ClientLine[],
    models: models.results as ModelLine[],
    outcomes: outcomes.results[0] as Outcomes,
    finding: finding.results[0] as Finding,
    /** What mother agencies get out of the commission. */
    mothers: (mothers.results[0] as { due: number }).due,
  };
}

const pounds = (pence: number) => pence / 100;
/** The reports that aren't about one calendar year. Null when the name isn't one of them. */
async function insightCsv(member: Member, sheet: string) {
  const money = (name: string) => `${name} (${member.org.currency})`;
  switch (sheet) {
    case "ahead": return writeCsv([["Month", "Confirmed", money("Confirmed fees"), "On option", money("Option fees"), "Enquiries", money("Enquiry fees")], ...(await monthsAhead(member)).months.map((m) => [m.month, m.confirmed, pounds(m.confirmed_fees), m.option, pounds(m.option_fees), m.enquiry, pounds(m.enquiry_fees)])]);
    case "habits": return writeCsv([["Client", "Habit", "First booking", "Last booking", "Usual gap in days", "Last 12 months", "Year before", money("Fees, last 12 months")], ...(await clientHabits(member)).map((c) => [c.name, habitNames[c.habit], c.first, c.last, c.gap ?? "", c.lastYear, c.yearBefore, pounds(c.fees)])]);
    case "results": return writeCsv([["Model", "Bookings", "Days", money("Fees"), "Put forward", "Chosen", "Days away", "Last worked", "Next booking"], ...(await modelResults(member)).map((m) => [m.name, m.bookings, m.days, pounds(m.fees), m.put_forward, m.chosen, m.away, m.last_on ?? "", m.next_on ?? ""])]);
    default: return null;
  }
}
/** One part of a year's report for a spreadsheet. */
export async function reportCsv(member: Member, sheet: string, year: number) {
  const other = await insightCsv(member, sheet);
  if (other) return other;
  const report = await yearReport(member, year);
  const money = (name: string) => `${name} (${member.org.currency})`;
  switch (sheet) {
    case "months": return writeCsv([["Month", "Bookings", "Model days", money("Invoiced before tax"), money("Commission")], ...report.months.map((m) => [m.month, m.bookings, m.days, pounds(m.invoiced), pounds(m.commission)])]);
    case "clients": return writeCsv([["Client", "Bookings", money("Invoiced before tax")], ...report.clients.map((c) => [c.name, c.bookings, pounds(c.invoiced)])]);
    case "models": return writeCsv([["Model", "Bookings", "Days", money("Earned before tax"), money("Commission"), money("Model’s share")], ...report.models.map((m) => [m.name, m.bookings, m.days, pounds(m.earned), pounds(m.commission), pounds(m.share)])]);
    default: throw new Refuse(404, "There is no such report.");
  }
}
