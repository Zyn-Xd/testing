import { isDay } from "../../format";
import { env } from "../../server/env";
import { writeCsv } from "../clients/csv";
import { shortDay } from "../bookings/days";
import type { Org } from "../types";
import { monthsLater, quarters, type Stretch, yearOf } from "./periods";
import { todayFor } from "./settings";
import { hundredths } from "./sums";

/* Tax on what was invoiced, for checking with an accountant. The sums are the ones already on the papers, so nothing is rounded again. */

const LONGEST = 24;
/** Reads the days from an address. Anything odd, or more than two years, means this calendar year. */
export function taxPeriod(org: Org, from: unknown, to: unknown): Stretch {
  if (isDay(from) && isDay(to) && from <= to && from >= "2000-01-01" && to < monthsLater(from, LONGEST)) return { from, to };
  return yearOf("calendar", Number(todayFor(org).slice(0, 4)));
}

export type TaxRow = { rate: number; net: number; tax: number; credited_net: number; credited_tax: number };
export type TaxQuarter = Stretch & { rows: TaxRow[] };
export type TaxSummary = { currency: string; quarters: TaxQuarter[]; whole: TaxRow[] };
export const leftOf = (rows: TaxRow[]) => rows.reduce((sum, row) => ({ net: sum.net + row.net - row.credited_net, tax: sum.tax + row.tax - row.credited_tax }), { net: 0, tax: 0 });

/** One summary for each currency. Papers count on the day they were issued, and voided ones not at all. */
export async function taxSummary(orgId: string, period: Stretch): Promise<TaxSummary[]> {
  const parts = quarters(period);
  const { results } = await env.DB.prepare(
    `SELECT d.currency, q.key AS part, l.tax_rate AS rate,
       sum(CASE d.kind WHEN 'invoice' THEN l.net ELSE 0 END) AS net, sum(CASE d.kind WHEN 'invoice' THEN l.tax ELSE 0 END) AS tax,
       sum(CASE d.kind WHEN 'credit' THEN l.net ELSE 0 END) AS credited_net, sum(CASE d.kind WHEN 'credit' THEN l.tax ELSE 0 END) AS credited_tax
     FROM money_documents d JOIN money_lines l ON l.document_id = d.id JOIN json_each(?2) q ON d.issued_on BETWEEN q.value ->> 'from' AND q.value ->> 'to'
     WHERE d.org_id = ?1 AND d.kind IN ('invoice', 'credit') AND d.state = 'issued' GROUP BY d.currency, q.key, l.tax_rate ORDER BY d.currency, q.key, l.tax_rate DESC`,
  ).bind(orgId, JSON.stringify(parts)).all<TaxRow & { currency: string; part: number }>();
  return [...new Set(results.map((row) => row.currency))].map((currency) => {
    const mine = results.filter((row) => row.currency === currency).map(({ currency: _, part, ...row }) => ({ part: Number(part), row }));
    const whole = [...new Set(mine.map(({ row }) => row.rate))].sort((a, b) => b - a).map((rate) =>
      mine.filter(({ row }) => row.rate === rate).reduce((sum, { row }) => ({ rate, net: sum.net + row.net, tax: sum.tax + row.tax, credited_net: sum.credited_net + row.credited_net, credited_tax: sum.credited_tax + row.credited_tax }), { rate, net: 0, tax: 0, credited_net: 0, credited_tax: 0 }));
    return { currency, whole, quarters: parts.map((part, n) => ({ ...part, rows: mine.filter((one) => one.part === n).map(({ row }) => row) })) };
  });
}

export async function taxCsv(org: Org, period: Stretch) {
  const amount = (pence: number) => pence / 100;
  const list = await taxSummary(org.id, period);
  return writeCsv([
    ["From", "To", "Currency", "Tax rate %", "Invoiced before tax", "Tax on invoices", "Credited before tax", "Tax on credit notes", "Before tax", "Tax"],
    ...list.flatMap(({ currency, quarters: parts }) => parts.flatMap(({ from, to, rows }) => rows.map((row) => [from, to, currency, hundredths(row.rate), amount(row.net), amount(row.tax), amount(row.credited_net), amount(row.credited_tax), amount(row.net - row.credited_net), amount(row.tax - row.credited_tax)]))),
  ]);
}
export const periodText = ({ from, to }: Stretch) => `${shortDay(from)} to ${shortDay(to)}`;
