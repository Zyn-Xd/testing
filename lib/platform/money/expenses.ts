import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { day, type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { change } from "./change";
import { PAGE } from "./documents";
import { type ExpenseRow, expenseCategories } from "./types";

const columns = `e.id, e.spent_on, e.category, e.supplier, e.description, e.amount, e.rebill, e.client_id, e.job_id, c.name AS client_name, d.id AS document_id, d.number AS document_number
  FROM money_expenses e LEFT JOIN clients c ON c.id = e.client_id
  LEFT JOIN money_documents d ON d.id = (SELECT l.document_id FROM money_lines l JOIN money_documents x ON x.id = l.document_id WHERE l.expense_id = e.id AND x.state <> 'void')`;

/** Both are empty for everything. They come from the address, so anything odd counts as empty. */
export type ExpenseFilter = { year: string; category: string };
export const readExpenseFilter = (year: unknown, category: unknown): ExpenseFilter => ({ year: typeof year === "string" && /^20\d\d$/.test(year) ? year : "", category: expenseCategories.find((name) => name === category) ?? "" });
const FOUND = "e.org_id = ?1 AND (?2 = '' OR substr(e.spent_on, 1, 4) = ?2) AND (?3 = '' OR e.category = ?3)";

/** What each category cost, the biggest first, and which years there are. */
export async function expenseSums(orgId: string, { year }: ExpenseFilter) {
  const [sums, years] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare("SELECT category, count(*) AS count, sum(amount) AS amount FROM money_expenses WHERE org_id = ?1 AND (?2 = '' OR substr(spent_on, 1, 4) = ?2) GROUP BY category ORDER BY amount DESC, category").bind(orgId, year),
    env.DB.prepare("SELECT DISTINCT substr(spent_on, 1, 4) AS year FROM money_expenses WHERE org_id = ? ORDER BY year DESC LIMIT 50").bind(orgId),
  ]);
  return { sums: sums.results as { category: string; count: number; amount: number }[], years: years.results.map((row) => String(row.year)) };
}

export async function listExpenses(orgId: string, page: number, { year, category }: ExpenseFilter) {
  const { results } = await env.DB.prepare(`SELECT ${columns} WHERE ${FOUND} ORDER BY e.spent_on DESC, e.id LIMIT ?4 OFFSET ?5`).bind(orgId, year, category, PAGE + 1, (page - 1) * PAGE).all<ExpenseRow>();
  return { rows: results.slice(0, PAGE), more: results.length > PAGE };
}
/** Expenses to charge on that aren't on an invoice yet. */
export const listRebills = async (orgId: string) =>
  (await env.DB.prepare(`SELECT ${columns} WHERE e.org_id = ? AND e.rebill = 1 AND e.client_id IS NOT NULL AND d.id IS NULL ORDER BY e.spent_on LIMIT 300`).bind(orgId).all<ExpenseRow>()).results;

async function read(orgId: string, input: Input) {
  const client = input.client_id ? await getCore("clients", orgId, input.client_id) : null;
  const job = input.job_id ? await getCore("jobs", orgId, input.job_id) : null;
  if (input.rebill === true && !client) throw new Refuse(400, "Choose the client to charge it to.");
  return [
    day(input.spent_on, "The date"),
    oneOf(input.category, expenseCategories, "The category"),
    text(input.supplier, "Who was paid", 120, false),
    text(input.description, "What it was for", 200),
    whole(input.amount, "The amount (in pence)", 1, 1_000_000_000),
    input.rebill === true ? 1 : 0,
    client?.id ?? null,
    job?.id ?? null,
  ];
}

export async function addExpense(member: Member, input: Input) {
  const id = newId();
  const now = Date.now();
  await change([
    env.DB.prepare("INSERT INTO money_expenses (spent_on, category, supplier, description, amount, rebill, client_id, job_id, id, org_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(...(await read(member.org.id, input)), id, member.org.id, now, now),
    logged(member, "added an expense", "", id),
  ]);
  return id;
}

async function mustExist(orgId: string, id: string) {
  if (!(await env.DB.prepare("SELECT 1 AS found FROM money_expenses WHERE id = ? AND org_id = ?").bind(id, orgId).first())) throw new Refuse(404, "That expense doesn’t exist.");
}
export async function saveExpense(member: Member, id: string, input: Input) {
  await mustExist(member.org.id, id);
  await change([
    env.DB.prepare("UPDATE money_expenses SET spent_on = ?, category = ?, supplier = ?, description = ?, amount = ?, rebill = ?, client_id = ?, job_id = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(...(await read(member.org.id, input)), Date.now(), id, member.org.id),
    logged(member, "changed an expense", "", id),
  ]);
}
export async function deleteExpense(member: Member, id: string) {
  await mustExist(member.org.id, id);
  await change([env.DB.prepare("DELETE FROM money_expenses WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted an expense", "")]);
}
