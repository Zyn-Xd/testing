import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { day, type Input, items, object, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { change } from "./change";
import { getDocument, getLines } from "./documents";
import { getSettings } from "./settings";
import { afterDiscount, lineSums, totals } from "./sums";
import type { DraftLine, Kind } from "./types";

const MOST_LINES = 100;
type Draft = { client_id: string | null; job_id: string | null; bill_name: string; bill_details: string; reference: string; due_on: string | null; notes: string; terms: string; lines: DraftLine[] };

/** The editor sends the price before any money off. */
function readLine(value: unknown, kind: Kind): DraftLine {
  const line = object(value);
  const model_id = text(line.model_id, "The model", 60, false) || null;
  const price = whole(line.unit_price, "A price (in pence)", 0, 1_000_000_000);
  const discount = whole(line.discount ?? 0, "Money off (in hundredths of a percent)", 0, 10_000);
  return {
    description: text(line.description, "A line’s description", 300),
    quantity: whole(line.quantity, "A quantity (in hundredths)", 1, 1_000_000),
    unit_price: afterDiscount(price, discount),
    discount,
    full_price: discount ? price : null,
    tax_rate: whole(line.tax_rate, "A tax rate (in hundredths of a percent)", 0, 10_000),
    model_id,
    commission: model_id ? whole(line.commission, "A commission (in hundredths of a percent)", 0, 10_000) : 0,
    expense_id: (kind === "invoice" && text(line.expense_id, "The expense", 60, false)) || null,
  };
}

/** Refuses unless every id in the list is one this workspace's `sql` finds. */
async function allFound(sql: string, ids: (string | null)[], problem: string, ...rest: unknown[]) {
  const wanted = [...new Set(ids.filter((id) => id !== null))];
  if (!wanted.length) return;
  const found = await env.DB.prepare(sql).bind(JSON.stringify(wanted), ...rest).first<{ n: number }>();
  if (found?.n !== wanted.length) throw new Refuse(404, problem);
}

async function readDraft(orgId: string, kind: Kind, input: Input): Promise<Draft> {
  const client = await getCore("clients", orgId, input.client_id);
  const job = input.job_id ? await getCore("jobs", orgId, input.job_id) : null;
  const lines = items(input.lines, "lines", MOST_LINES).map((line) => readLine(line, kind));
  await Promise.all([
    allFound("SELECT count(*) AS n FROM models WHERE id IN (SELECT value FROM json_each(?)) AND org_id = ?", lines.map((l) => l.model_id), "That model doesn’t exist.", orgId),
    allFound("SELECT count(*) AS n FROM money_expenses WHERE id IN (SELECT value FROM json_each(?)) AND org_id = ? AND client_id = ? AND rebill = 1", lines.map((l) => l.expense_id), "That expense isn’t one to rebill to this client.", orgId, client.id),
  ]);
  return {
    client_id: client.id,
    job_id: job?.id ?? null,
    bill_name: text(input.bill_name, "The name to bill", 160, false) || client.name,
    bill_details: text(input.bill_details, "The billing address", 500, false),
    reference: text(input.reference, "The reference", 80, false),
    due_on: day(input.due_on, kind === "quote" ? "The last day to accept" : "The due date", false),
    notes: text(input.notes, "The note", 2000, false),
    terms: text(input.terms, "The terms", 2000, false),
    lines,
  };
}

/** One statement however many lines there are. */
const insertLines = (orgId: string, documentId: string, lines: DraftLine[]) =>
  env.DB.prepare(
    `INSERT INTO money_lines (id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax, model_id, commission, expense_id, discount, full_price)
     SELECT value ->> 'id', ?1, ?2, key, value ->> 'description', value ->> 'quantity', value ->> 'unit_price', value ->> 'tax_rate', value ->> 'net', value ->> 'tax', value ->> 'model_id', value ->> 'commission', value ->> 'expense_id', coalesce(value ->> 'discount', 0), value ->> 'full_price' FROM json_each(?3)`,
  ).bind(orgId, documentId, JSON.stringify(lines.map((line) => ({ ...line, ...lineSums(line), id: newId() }))));

/** `also` is saved in the same batch, for whatever has to be true of the document it came from. */
export async function addDraft(member: Member, kind: Kind, draft: Draft, from: { job?: string; quote?: string } = {}, also: (id: string) => Statement[] = () => []) {
  const id = newId();
  const now = Date.now();
  const { net, tax, total } = totals(draft.lines.map(lineSums));
  await change([
    env.DB.prepare(
      `INSERT INTO money_documents (id, org_id, kind, currency, client_id, job_id, from_job_id, from_quote_id, bill_name, bill_details, reference, due_on, notes, terms, net, tax, total, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, member.org.id, kind, member.org.currency, draft.client_id, draft.job_id, from.job ?? null, from.quote ?? null, draft.bill_name, draft.bill_details, draft.reference, draft.due_on, draft.notes, draft.terms, net, tax, total, now, now),
    insertLines(member.org.id, id, draft.lines),
    logged(member, `started ${kind === "quote" ? "a quote" : "an invoice"}`, draft.bill_name, id),
    ...also(id),
  ]);
  return id;
}

export const createDraft = async (member: Member, kind: Kind, input: Input) => addDraft(member, kind, await readDraft(member.org.id, kind, input));

export async function saveDraft(member: Member, id: string, input: Input) {
  const orgId = member.org.id;
  const { kind } = await getDocument(orgId, id);
  const version = whole(input.version, "The version", 1, Number.MAX_SAFE_INTEGER - 1);
  const draft = await readDraft(orgId, kind, input);
  const { net, tax, total } = totals(draft.lines.map(lineSums));
  await change([
    env.DB.prepare(
      `UPDATE money_documents SET client_id = ?, job_id = ?, bill_name = ?, bill_details = ?, reference = ?, due_on = ?, notes = ?, terms = ?, net = ?, tax = ?, total = ?, version = ?, updated_at = ? WHERE id = ? AND org_id = ?`,
    ).bind(draft.client_id, draft.job_id, draft.bill_name, draft.bill_details, draft.reference, draft.due_on, draft.notes, draft.terms, net, tax, total, version + 1, Date.now(), id, orgId),
    env.DB.prepare("DELETE FROM money_lines WHERE document_id = ? AND org_id = ?").bind(id, orgId),
    insertLines(orgId, id, draft.lines),
  ]);
  return version + 1;
}

export async function deleteDraft(member: Member, id: string) {
  const found = await getDocument(member.org.id, id);
  await change([
    env.DB.prepare("DELETE FROM money_documents WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    logged(member, `deleted a draft ${found.kind}`, found.bill_name),
  ]);
}

/** A draft invoice from a booking's models and their fees. The database allows one at a time for each booking. */
export async function invoiceFromJob(member: Member, jobId: unknown) {
  const job = await getCore("jobs", member.org.id, jobId);
  if (job.status === "cancelled") throw new Refuse(409, "This booking was cancelled.");
  const [client, settings, fees] = await Promise.all([
    job.client_id ? getCore("clients", member.org.id, job.client_id) : null,
    getSettings(member.org.id),
    env.DB.prepare("SELECT m.id, m.name, j.fee FROM job_models j JOIN models m ON m.id = j.model_id WHERE j.job_id = ? AND j.org_id = ? AND j.fee > 0 ORDER BY m.name LIMIT ?").bind(job.id, member.org.id, MOST_LINES).all<{ id: string; name: string; fee: number }>(),
  ]);
  if (!fees.results.length) throw new Refuse(409, "This booking has no models with a fee yet.");
  return addDraft(
    member,
    "invoice",
    {
      client_id: client?.id ?? null, job_id: job.id, bill_name: client?.name ?? "", bill_details: "", reference: "", due_on: null, notes: "", terms: settings.terms,
      lines: fees.results.map((m) => ({ description: `${m.name}, ${job.title}`.slice(0, 300), quantity: 100, unit_price: m.fee, tax_rate: settings.tax_rate, model_id: m.id, commission: settings.commission, expense_id: null })),
    },
    { job: job.id },
  );
}

/** A draft invoice with the same lines as an accepted quote. */
export async function invoiceFromQuote(member: Member, quoteId: unknown) {
  const quote = await getDocument(member.org.id, quoteId);
  if (quote.kind !== "quote") throw new Refuse(404, "That quote doesn’t exist.");
  const lines = await getLines(member.org.id, quote.id);
  return addDraft(member, "invoice", { ...quote, due_on: null, lines }, { quote: quote.id });
}
