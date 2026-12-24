import { cell } from "../../admin/csv";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type ChargeKind, chargeNames } from "./charge-kinds";
import { numberText, statusOf } from "./sums";
import type { DocumentRow } from "./types";

const MOST = 20_000;
type Row = Record<string, string | number | null>;
type Column = [string, (row: Row) => string | number | null];
const money = (name: string) => (row: Row) => Number(row[name]) / 100;
const plain = (name: string) => (row: Row) => row[name];
const invoiceNumber = (row: Row) => numberText("invoice", row.number as number | null);

const sheets: Record<string, { sql: string; columns: (today: string) => Column[] }> = {
  invoices: {
    sql: "SELECT * FROM money_invoices WHERE org_id = ?1 AND state <> 'draft' AND (?2 = '' OR substr(issued_on, 1, 4) = ?2) ORDER BY number LIMIT ?3",
    columns: (today) => [
      ["Number", invoiceNumber], ["Issued", plain("issued_on")], ["Due", plain("due_on")], ["Status", (row) => statusOf(row as unknown as DocumentRow, today)], ["Billed to", plain("bill_name")], ["Reference", plain("reference")], ["Currency", plain("currency")],
      ["Before tax", money("net")], ["Tax", money("tax")], ["Total", money("total")], ["Credited", money("credited")], ["Paid", money("paid")], ["Still owed", (row) => (row.state === "void" ? 0 : Number(row.balance) / 100)],
    ],
  },
  credits: {
    sql: "SELECT c.*, i.number AS invoice FROM money_documents c JOIN money_documents i ON i.id = c.credits_id WHERE c.org_id = ?1 AND c.kind = 'credit' AND c.state = 'issued' AND (?2 = '' OR substr(c.issued_on, 1, 4) = ?2) ORDER BY c.number LIMIT ?3",
    columns: () => [["Number", (row) => numberText("credit", row.number as number)], ["Issued", plain("issued_on")], ["Invoice", (row) => numberText("invoice", row.invoice as number)], ["Billed to", plain("bill_name")], ["Currency", plain("currency")], ["Before tax", money("net")], ["Tax", money("tax")], ["Total", money("total")], ["Reason", plain("notes")]],
  },
  payments: {
    sql: "SELECT p.*, d.number, d.bill_name, d.currency FROM money_payments p JOIN money_documents d ON d.id = p.invoice_id WHERE p.org_id = ?1 AND (?2 = '' OR substr(p.paid_on, 1, 4) = ?2) ORDER BY p.paid_on, p.created_at LIMIT ?3",
    columns: () => [["Date", plain("paid_on")], ["Kind", plain("kind")], ["Invoice", invoiceNumber], ["Billed to", plain("bill_name")], ["Currency", plain("currency")], ["Amount", (row) => (row.kind === "refund" ? -1 : 1) * (Number(row.amount) / 100)], ["How", plain("method")], ["Note", plain("note")]],
  },
  expenses: {
    sql: "SELECT e.*, c.name AS client FROM money_expenses e LEFT JOIN clients c ON c.id = e.client_id WHERE e.org_id = ?1 AND (?2 = '' OR substr(e.spent_on, 1, 4) = ?2) ORDER BY e.spent_on, e.id LIMIT ?3",
    columns: () => [["Date", plain("spent_on")], ["Category", plain("category")], ["Paid to", plain("supplier")], ["For", plain("description")], ["Amount", money("amount")], ["Charge to client", (row) => (row.rebill ? "yes" : "no")], ["Client", plain("client")]],
  },
  payouts: {
    sql: "SELECT * FROM money_payouts WHERE org_id = ?1 AND (?2 = '' OR substr(paid_on, 1, 4) = ?2) ORDER BY paid_on, created_at LIMIT ?3",
    columns: () => [["Date", plain("paid_on")], ["Model", plain("model_name")], ["Amount", money("amount")], ["Note", plain("note")]],
  },
  charges: {
    sql: "SELECT * FROM money_charges WHERE org_id = ?1 AND (?2 = '' OR substr(charged_on, 1, 4) = ?2) ORDER BY charged_on, created_at LIMIT ?3",
    columns: () => [["Date", plain("charged_on")], ["Model", plain("model_name")], ["Kind", (row) => chargeNames[row.kind as ChargeKind]], ["For", plain("what")], ["Amount", money("amount")]],
  },
  mothers: {
    sql: "SELECT p.*, a.name FROM mother_payouts p JOIN mother_agencies a ON a.id = p.agency_id WHERE p.org_id = ?1 AND (?2 = '' OR substr(p.paid_on, 1, 4) = ?2) ORDER BY p.paid_on, p.created_at LIMIT ?3",
    columns: () => [["Date", plain("paid_on")], ["Mother agency", plain("name")], ["Amount", money("amount")], ["Note", plain("note")]],
  },
};

/** One sheet as CSV. `cell` keeps text from running as a spreadsheet formula. Too many rows is a refusal, never a silent cut. */
export async function sheetCsv(orgId: string, name: string, year: string, today: string) {
  if (!Object.hasOwn(sheets, name)) throw new Refuse(404, "There is no such export.");
  if (year && !/^\d{4}$/.test(year)) throw new Refuse(400, "The year isn’t a year.");
  const { sql, columns } = sheets[name];
  const { results } = await env.DB.prepare(sql).bind(orgId, year, MOST + 1).all<Row>();
  if (results.length > MOST) throw new Refuse(413, `That is more than ${MOST} rows. Choose one year at a time.`);
  const cols = columns(today);
  // The byte order mark tells Excel to read accents correctly.
  return `\ufeff${[cols.map(([title]) => cell(title)), ...results.map((row) => cols.map(([, read]) => cell(read(row) ?? "")))].map((row) => row.join(",")).join("\r\n")}\r\n`;
}
