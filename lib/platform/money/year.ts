import { env } from "../../server/env";
import { getCore } from "../core";
import type { ChargeKind } from "./charge-kinds";
import { type Stretch, type YearKind, yearKinds, yearOf, yearWith } from "./periods";

/* One model's year. Work counts on the day it was invoiced, with anything credited later taken off, the same as everywhere else in Money. */

export const ROWS = 500;
type Sums = { before: number; net: number; fee: number; share: number; charged: number; paid: number };
export type YearStatement = Stretch & {
  sums: Sums; after: number;
  work: { id: string; issued_on: string; bill_name: string; description: string; net: number; fee: number; share: number }[];
  payouts: { id: string; paid_on: string; amount: number; note: string }[];
  charges: { id: string; charged_on: string; kind: ChargeKind; what: string; amount: number }[];
  more: boolean;
};

/** Reads which year from an address. Anything odd means the one today is in. */
export function chosenYear(kind: unknown, year: unknown, today: string): { kind: YearKind; year: number; latest: number } {
  const found = yearKinds.find((name) => name === kind) ?? "calendar";
  const latest = yearWith(found, today);
  const asked = typeof year === "string" && /^20\d\d$/.test(year) ? Number(year) : latest;
  return { kind: found, year: Math.min(asked, latest), latest };
}

export async function yearStatement(orgId: string, modelId: string, kind: YearKind, year: number): Promise<YearStatement> {
  const model = await getCore("models", orgId, modelId);
  const { from, to } = yearOf(kind, year);
  const ask = (sql: string) => env.DB.prepare(sql).bind(orgId, model.id, from, to);
  const [sums, work, payouts, charges] = await env.DB.batch<unknown>([
    ask(
      `SELECT coalesce((SELECT sum(share) FROM money_earnings WHERE org_id = ?1 AND model_id = ?2 AND issued_on < ?3), 0)
           - coalesce((SELECT sum(amount) FROM money_payouts WHERE org_id = ?1 AND model_id = ?2 AND paid_on < ?3), 0)
           - coalesce((SELECT sum(amount) FROM money_charges WHERE org_id = ?1 AND model_id = ?2 AND charged_on < ?3), 0) AS before,
         coalesce(sum(net), 0) AS net, coalesce(sum(fee), 0) AS fee, coalesce(sum(share), 0) AS share,
         coalesce((SELECT sum(amount) FROM money_payouts WHERE org_id = ?1 AND model_id = ?2 AND paid_on BETWEEN ?3 AND ?4), 0) AS paid,
         coalesce((SELECT sum(amount) FROM money_charges WHERE org_id = ?1 AND model_id = ?2 AND charged_on BETWEEN ?3 AND ?4), 0) AS charged
       FROM money_earnings WHERE org_id = ?1 AND model_id = ?2 AND issued_on BETWEEN ?3 AND ?4`,
    ),
    ask(`SELECT id, issued_on, bill_name, description, net, fee, share FROM money_earnings WHERE org_id = ?1 AND model_id = ?2 AND issued_on BETWEEN ?3 AND ?4 ORDER BY issued_on, number, position LIMIT ${ROWS + 1}`),
    ask(`SELECT id, paid_on, amount, note FROM money_payouts WHERE org_id = ?1 AND model_id = ?2 AND paid_on BETWEEN ?3 AND ?4 ORDER BY paid_on, created_at LIMIT ${ROWS + 1}`),
    ask(`SELECT id, charged_on, kind, what, amount FROM money_charges WHERE org_id = ?1 AND model_id = ?2 AND charged_on BETWEEN ?3 AND ?4 ORDER BY charged_on, created_at LIMIT ${ROWS + 1}`),
  ]);
  const found = sums.results[0] as Sums;
  const lists = [work.results, payouts.results, charges.results];
  return {
    from, to, sums: found, after: found.before + found.share - found.charged - found.paid, more: lists.some((list) => list.length > ROWS),
    work: work.results.slice(0, ROWS) as YearStatement["work"], payouts: payouts.results.slice(0, ROWS) as YearStatement["payouts"], charges: charges.results.slice(0, ROWS) as YearStatement["charges"],
  };
}
