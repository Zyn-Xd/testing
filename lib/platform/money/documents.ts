import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import type { DocumentRow, Kind, LineRow, LinkRow, PaymentRow } from "./types";

/** One quote, invoice or credit note, only if it belongs to this workspace. Invoices come with what's paid and owed. */
export async function getDocument(orgId: string, id: unknown): Promise<DocumentRow> {
  const row = typeof id === "string" ? await env.DB.prepare("SELECT * FROM money_documents WHERE id = ? AND org_id = ?").bind(id, orgId).first<DocumentRow>() : null;
  if (!row) throw new Refuse(404, "That document doesn’t exist.");
  if (row.kind !== "invoice") return row;
  return (await env.DB.prepare("SELECT * FROM money_invoices WHERE id = ? AND org_id = ?").bind(id, orgId).first<DocumentRow>()) ?? row;
}

export const getLines = async (orgId: string, documentId: string) =>
  (await env.DB.prepare("SELECT id, description, quantity, unit_price, tax_rate, net, tax, model_id, commission, expense_id, discount, full_price FROM money_lines WHERE document_id = ? AND org_id = ? ORDER BY position").bind(documentId, orgId).all<LineRow>()).results;

export type Credited = { line_id: string; net: number; tax: number };
/** How much of each of an invoice's lines has been credited so far. */
export const getCredited = async (orgId: string, invoiceId: string) =>
  (await env.DB.prepare("SELECT l.credits_line_id AS line_id, sum(l.net) AS net, sum(l.tax) AS tax FROM money_lines l JOIN money_documents d ON d.id = l.document_id WHERE d.credits_id = ? AND d.org_id = ? AND d.state = 'issued' GROUP BY l.credits_line_id").bind(invoiceId, orgId).all<Credited>()).results;

type Related = { id: string; kind: Kind; state: string; number: number | null; total: number };
/** Everything that hangs off an issued document. */
export async function getAround(orgId: string, doc: DocumentRow) {
  const [payments, links, related] = await Promise.all([
    env.DB.prepare("SELECT id, kind, amount, paid_on, method, note FROM money_payments WHERE invoice_id = ? AND org_id = ? ORDER BY paid_on, created_at LIMIT 500").bind(doc.id, orgId).all<PaymentRow>(),
    env.DB.prepare("SELECT id, expires_at, cancelled_at, created_at FROM money_links WHERE document_id = ? AND org_id = ? AND cancelled_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 50").bind(doc.id, orgId, Date.now()).all<LinkRow>(),
    env.DB.prepare("SELECT id, kind, state, number, total FROM money_documents WHERE org_id = ?1 AND (credits_id = ?2 OR from_quote_id = ?2 OR id = ?3 OR id = ?4) ORDER BY created_at LIMIT 100").bind(orgId, doc.id, doc.credits_id, doc.from_quote_id).all<Related>(),
  ]);
  return { payments: payments.results, links: links.results, related: related.results };
}

// The words in the address bar pick one of these. Their text never goes into the query.
const invoiceFilters = {
  all: "1", draft: "state = 'draft'", unpaid: "state = 'issued' AND balance > 0", overdue: "state = 'issued' AND balance > 0 AND due_on < ?2", paid: "state = 'issued' AND balance <= 0", void: "state = 'void'",
};
const quoteFilters = { all: "1", draft: "state = 'draft'", sent: "state = 'issued'", accepted: "state = 'accepted'", declined: "state = 'declined'", void: "state = 'void'" };
export const filtersFor = (kind: "quote" | "invoice"): Record<string, string> => (kind === "invoice" ? invoiceFilters : quoteFilters);

export const PAGE = 50;
export async function listDocuments(orgId: string, kind: "quote" | "invoice", { filter, find, page, today }: { filter: string; find: string; page: number; today: string }) {
  const filters = filtersFor(kind);
  const where = Object.hasOwn(filters, filter) ? filters[filter] : "1";
  const from = kind === "invoice" ? "money_invoices" : "money_documents";
  const { results } = await env.DB.prepare(
    `SELECT * FROM ${from} WHERE org_id = ?1 AND kind = ?3 AND ?2 = ?2 AND (${where}) AND (?4 = '' OR instr(lower(bill_name), lower(?4)) OR instr(lower(reference), lower(?4)) OR number = ?5) ORDER BY created_at DESC, id LIMIT ?6 OFFSET ?7`,
  ).bind(orgId, today, kind, find, Number(find.replace(/\D/g, "")) || null, PAGE + 1, (page - 1) * PAGE).all<DocumentRow>();
  return { rows: results.slice(0, PAGE), more: results.length > PAGE };
}

/** What a new invoice can start from: bookings with fees, and accepted quotes, that don't have one yet. */
export async function invoiceStarts(orgId: string) {
  const [jobs, quotes] = await Promise.all([
    env.DB.prepare(
      `SELECT j.id, j.title, j.starts_on, c.name AS client, (SELECT sum(fee) FROM job_models f WHERE f.job_id = j.id AND f.org_id = j.org_id) AS fees
       FROM jobs j LEFT JOIN clients c ON c.id = j.client_id
       WHERE j.org_id = ?1 AND j.status IN ('confirmed', 'done') AND EXISTS (SELECT 1 FROM job_models f WHERE f.job_id = j.id AND f.org_id = ?1 AND f.fee > 0)
         AND NOT EXISTS (SELECT 1 FROM money_documents d WHERE d.org_id = ?1 AND d.from_job_id = j.id AND d.state <> 'void') ORDER BY j.starts_on DESC LIMIT 50`,
    ).bind(orgId).all<{ id: string; title: string; starts_on: string | null; client: string | null; fees: number }>(),
    env.DB.prepare(
      `SELECT q.id, q.number, q.bill_name, q.total FROM money_documents q WHERE q.org_id = ?1 AND q.kind = 'quote' AND q.state = 'accepted'
         AND NOT EXISTS (SELECT 1 FROM money_documents d WHERE d.org_id = ?1 AND d.from_quote_id = q.id AND d.state <> 'void') ORDER BY q.answered_at DESC LIMIT 50`,
    ).bind(orgId).all<{ id: string; number: number; bill_name: string; total: number }>(),
  ]);
  return { jobs: jobs.results, quotes: quotes.results };
}
