import { cell } from "../../admin/csv";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { numberText } from "./sums";

/** `amount` is what it adds to what the client owes, so payments and credit notes are below zero. */
export type StatementLine = { day: string; what: "invoice" | "credit" | "payment" | "refund"; number: number; document_id: string; amount: number };
export type Statement = { currency: string; before: number; lines: (StatementLine & { balance: number })[]; after: number };
const MOST = 5000;

/** Works out the balance after each line. Lines before `from` only count towards the opening balance. */
export function statementsFrom(lines: (StatementLine & { currency: string })[], from: string): Statement[] {
  const found = new Map<string, Statement>();
  for (const { currency, ...line } of lines) {
    const statement = found.get(currency) ?? { currency, before: 0, lines: [], after: 0 };
    found.set(currency, statement);
    statement.after += line.amount;
    if (line.day < from) statement.before = statement.after;
    else statement.lines.push({ ...line, balance: statement.after });
  }
  return [...found.values()].filter((s) => s.lines.length || s.after);
}

/** Everything invoiced to and paid by a client up to a day, one statement for each currency. Issued invoices stay with a merged client, so those are followed here. */
export async function clientStatements(orgId: string, clientId: string, from: string, to: string) {
  const { results } = await env.DB.prepare(
    `WITH mine AS (SELECT d.id, d.kind, d.number, d.currency, d.issued_on, d.total, d.credits_id FROM money_documents d WHERE d.org_id = ?1 AND d.kind = 'invoice' AND d.state = 'issued'
        AND (d.client_id = ?2 OR d.client_id IN (SELECT from_id FROM client_merges WHERE org_id = ?1 AND into_id = ?2)))
     SELECT day, what, number, document_id, amount, currency FROM (
       SELECT issued_on AS day, 'invoice' AS what, number, id AS document_id, total AS amount, currency, 0 AS place FROM mine
       UNION ALL SELECT c.issued_on, 'credit', c.number, c.id, -c.total, m.currency, 1 FROM money_documents c JOIN mine m ON m.id = c.credits_id WHERE c.org_id = ?1 AND c.kind = 'credit' AND c.state = 'issued'
       UNION ALL SELECT p.paid_on, p.kind, m.number, m.id, CASE p.kind WHEN 'payment' THEN -p.amount ELSE p.amount END, m.currency, 2 FROM money_payments p JOIN mine m ON m.id = p.invoice_id WHERE p.org_id = ?1
     ) WHERE day <= ?3 ORDER BY day, place, number LIMIT ${MOST + 1}`,
  ).bind(orgId, clientId, to).all<StatementLine & { currency: string }>();
  if (results.length > MOST) throw new Refuse(413, "That is too much for one statement. Use the exports under Money instead.");
  return statementsFrom(results, from);
}

export const lineName = ({ what, number }: Pick<StatementLine, "what" | "number">) =>
  what === "invoice" ? `Invoice ${numberText("invoice", number)}` : what === "credit" ? `Credit note ${numberText("credit", number)}` : `${what === "payment" ? "Payment for" : "Refund of"} ${numberText("invoice", number)}`;

export function statementCsv(statements: Statement[], from: string, to: string) {
  const rows = statements.flatMap(({ currency, before, lines, after }) => [
    [from, "Balance before", currency, "", before / 100],
    ...lines.map((line) => [line.day, lineName(line), currency, line.amount / 100, line.balance / 100]),
    [to, "Balance", currency, "", after / 100],
  ]);
  return `\ufeff${[["Date", "What", "Currency", "Amount", "Balance"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}

/** The days asked for, or the last twelve months. */
export function statementDays(from: unknown, to: unknown, today: string) {
  const real = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value));
  const last = real(to) && to <= today ? to : today;
  const first = real(from) && from <= last ? from : `${Number(last.slice(0, 4)) - 1}${last.slice(4) === "-02-29" ? "-02-28" : last.slice(4)}`;
  return { from: first, to: last };
}
