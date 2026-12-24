import { addMonths, isoDay, monthOf } from "../../format";
import { env } from "../../server/env";

export type MonthSums = { month: string; invoiced: number; received: number; spent: number; paid_out: number };
export type Age = { late: number; count: number; owed: number };
export const ages = ["Not due yet", "1 to 30 days late", "31 to 60 days late", "61 to 90 days late", "More than 90 days late"];

/** Which row of `ages` an unpaid invoice is in, from `days`: how long ago it was due. */
const LATE = "CASE WHEN days <= 0 THEN 0 WHEN days <= 30 THEN 1 WHEN days <= 60 THEN 2 WHEN days <= 90 THEN 3 ELSE 4 END";

const MOST_OWING = 500;
/** `owed` has one amount for each of `ages`. An invoice whose client was deleted goes under the name on it. */
export type Owing = { client_id: string | null; name: string; owed: number[]; total: number };
/** Who owes what and how late it is, with the most overdue first. */
export async function owedByClient(orgId: string, today: string): Promise<Owing[]> {
  const { results } = await env.DB.prepare(
    `SELECT client_id, name, sum(balance) AS total, ${ages.map((_, n) => `sum(CASE WHEN late = ${n} THEN balance ELSE 0 END) AS late${n}`).join(", ")} FROM (
      SELECT client_id, name, balance, ${LATE} AS late FROM (
        SELECT c.id AS client_id, coalesce(c.name, i.bill_name) AS name, i.balance, CAST(julianday(?2) - julianday(i.due_on) AS INTEGER) AS days
        FROM money_invoices i LEFT JOIN clients c ON c.id = i.client_id AND c.org_id = i.org_id WHERE i.org_id = ?1 AND i.state = 'issued' AND i.balance > 0))
     GROUP BY client_id, CASE WHEN client_id IS NULL THEN name END ORDER BY total - late0 DESC, total DESC, name LIMIT ${MOST_OWING}`,
  ).bind(orgId, today).all<Record<string, number> & { client_id: string | null; name: string }>();
  return results.map((row) => ({ client_id: row.client_id, name: row.name, total: row.total, owed: ages.map((_, n) => row[`late${n}`]) }));
}

/** What is owed is added up one by one, so an advance to one model never hides what another is owed. */
export async function getOverview(orgId: string, today: string) {
  const { year, month } = addMonths(monthOf(today), -11);
  const from = isoDay(year, month, 1);
  const [months, unpaid, other] = await Promise.all([
    env.DB.prepare(
      `SELECT month, sum(invoiced) AS invoiced, sum(received) AS received, sum(spent) AS spent, sum(paid_out) AS paid_out FROM (
        SELECT substr(issued_on, 1, 7) AS month, CASE kind WHEN 'invoice' THEN total ELSE -total END AS invoiced, 0 AS received, 0 AS spent, 0 AS paid_out FROM money_documents WHERE org_id = ?1 AND kind IN ('invoice', 'credit') AND state = 'issued' AND issued_on >= ?2
        UNION ALL SELECT substr(paid_on, 1, 7), 0, CASE kind WHEN 'payment' THEN amount ELSE -amount END, 0, 0 FROM money_payments WHERE org_id = ?1 AND paid_on >= ?2
        UNION ALL SELECT substr(spent_on, 1, 7), 0, 0, amount, 0 FROM money_expenses WHERE org_id = ?1 AND spent_on >= ?2
        UNION ALL SELECT substr(paid_on, 1, 7), 0, 0, 0, amount FROM money_payouts WHERE org_id = ?1 AND paid_on >= ?2
        UNION ALL SELECT substr(charged_on, 1, 7), 0, 0, 0, amount FROM money_charges WHERE org_id = ?1 AND kind = 'advance' AND charged_on >= ?2
      ) GROUP BY month`,
    ).bind(orgId, from).all<MonthSums>(),
    env.DB.prepare(
      `SELECT ${LATE} AS late, count(*) AS count, sum(balance) AS owed
       FROM (SELECT balance, CAST(julianday(?2) - julianday(due_on) AS INTEGER) AS days FROM money_invoices WHERE org_id = ?1 AND state = 'issued' AND balance > 0) GROUP BY late`,
    ).bind(orgId, today).all<Age>(),
    env.DB.prepare(
      `SELECT coalesce((SELECT sum(-balance) FROM money_invoices WHERE org_id = ?1 AND state = 'issued' AND balance < 0), 0) AS to_refund,
        coalesce((SELECT sum(max(owed, 0)) FROM (SELECT sum(amount) AS owed FROM (
          SELECT model_id, share AS amount FROM money_earnings WHERE org_id = ?1 UNION ALL SELECT model_id, -amount FROM money_payouts WHERE org_id = ?1 AND model_id IS NOT NULL UNION ALL SELECT model_id, -amount FROM money_charges WHERE org_id = ?1 AND model_id IS NOT NULL
        ) GROUP BY model_id)), 0) AS owed_models,
        coalesce((SELECT sum(max(owed, 0)) FROM (SELECT sum(amount) AS owed FROM (SELECT agency_id, due AS amount FROM mother_earnings WHERE org_id = ?1 UNION ALL SELECT agency_id, -amount FROM mother_payouts WHERE org_id = ?1) GROUP BY agency_id)), 0) AS owed_mothers,
        coalesce((SELECT sum(e.amount) FROM money_expenses e WHERE e.org_id = ?1 AND e.rebill = 1 AND NOT EXISTS (SELECT 1 FROM money_lines l JOIN money_documents d ON d.id = l.document_id WHERE l.expense_id = e.id AND d.state <> 'void')), 0) AS to_rebill,
        (SELECT count(*) FROM money_documents WHERE org_id = ?1 AND kind = 'invoice' AND state = 'draft') AS drafts`,
    ).bind(orgId).first<{ to_refund: number; owed_models: number; owed_mothers: number; to_rebill: number; drafts: number }>(),
  ]);
  const empty = { invoiced: 0, received: 0, spent: 0, paid_out: 0 };
  return {
    months: Array.from({ length: 12 }, (_, i): MonthSums => {
      const at = addMonths({ year, month }, i);
      const name = isoDay(at.year, at.month, 1).slice(0, 7);
      return months.results.find((m) => m.month === name) ?? { month: name, ...empty };
    }).reverse(),
    ages: ages.map((_, late): Age => unpaid.results.find((a) => a.late === late) ?? { late, count: 0, owed: 0 }),
    ...(other ?? { to_refund: 0, owed_models: 0, owed_mothers: 0, to_rebill: 0, drafts: 0 }),
  };
}
