import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { hashToken, newId, newToken } from "../secrets";
import { notify } from "../team/notify";
import type { Member, Org } from "../types";
import { change } from "./change";
import { getDocument } from "./documents";
import { todayFor } from "./settings";
import { numberText } from "./sums";
import type { DocumentRow, LineRow } from "./types";

const DAY = 86_400_000;
export type SharedDocument = Pick<DocumentRow, "id" | "kind" | "state" | "number" | "currency" | "bill_name" | "bill_details" | "reference" | "seller" | "issued_on" | "due_on" | "notes" | "terms" | "net" | "tax" | "total" | "answered_by" | "answered_at" | "version" | "paid" | "credited" | "balance">;
export type PaperLine = Omit<LineRow, "model_id" | "commission" | "expense_id">;

export async function createLink(member: Member, id: string, input: Input) {
  const doc = await getDocument(member.org.id, id);
  if (doc.state === "draft" || doc.state === "void" || doc.kind === "credit") throw new Refuse(409, "Only an issued quote or invoice can be shared.");
  const token = newToken();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO money_links (id, org_id, document_id, hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, id, await hashToken(token), now + whole(input.days, "The number of days", 1, 365) * DAY, now),
    logged(member, `made a private link to ${doc.kind === "quote" ? "a quote" : "an invoice"}`, doc.bill_name, id),
  ]);
  return { path: `/s/money/${token}` };
}

export async function cancelLink(member: Member, id: string) {
  const found = await env.DB.prepare("UPDATE money_links SET cancelled_at = coalesce(cancelled_at, ?) WHERE id = ? AND org_id = ? RETURNING document_id").bind(Date.now(), id, member.org.id).first<{ document_id: string }>();
  if (!found) throw new Refuse(404, "That link doesn’t exist.");
}

/** A quote, invoice or credit note as its client may see it. Models, commission and payment notes are never read here. */
export async function readPaper(orgId: string, id: string) {
  const columns = "id, kind, state, number, currency, bill_name, bill_details, reference, seller, issued_on, due_on, notes, terms, net, tax, total, answered_by, answered_at, version";
  const [invoice, other, lines] = await Promise.all([
    env.DB.prepare(`SELECT ${columns}, paid, credited, balance FROM money_invoices WHERE id = ? AND org_id = ?`).bind(id, orgId).first<SharedDocument>(),
    env.DB.prepare(`SELECT ${columns} FROM money_documents WHERE id = ? AND org_id = ? AND kind <> 'invoice'`).bind(id, orgId).first<SharedDocument>(),
    env.DB.prepare("SELECT id, description, quantity, unit_price, tax_rate, net, tax, discount, full_price FROM money_lines WHERE document_id = ? AND org_id = ? ORDER BY position").bind(id, orgId).all<PaperLine>(),
  ]);
  const doc = invoice ?? other;
  return doc && { doc, lines: lines.results };
}

export async function openLink(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const link = await env.DB.prepare("SELECT l.document_id, l.org_id, o.timezone FROM money_links l JOIN orgs o ON o.id = l.org_id WHERE l.hash = ? AND l.cancelled_at IS NULL AND l.expires_at > ?")
    .bind(await hashToken(token), Date.now()).first<{ document_id: string; org_id: string; timezone: string }>();
  const paper = link && (await readPaper(link.org_id, link.document_id));
  return paper && { ...paper, org_id: link.org_id, today: todayFor({ timezone: link.timezone } as Org) };
}

/** A client's yes or no, by link or from their account. The database lets a quote be answered once, however many people press at the same moment. */
export async function answerPaper(doc: SharedDocument, input: Input, { orgId, today, userId = null }: { orgId: string; today: string; userId?: string | null }) {
  const answer = oneOf(input.answer, ["accepted", "declined"] as const, "The answer");
  const name = text(input.name, "Your name", 80);
  if (doc.kind !== "quote") throw new Refuse(409, "Only a quote can be answered.");
  if (doc.state !== "issued") throw new Refuse(409, "This quote has already been answered or withdrawn.");
  if (doc.due_on && doc.due_on < today) throw new Refuse(409, "This quote has expired. Ask for a new one.");
  const now = Date.now();
  await change([
    env.DB.prepare("UPDATE money_documents SET state = ?, answered_by = ?, answered_at = ?, version = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(answer, name, now, doc.version + 1, now, doc.id, orgId),
    env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), orgId, userId, `${answer} a quote ${userId ? "from their account" : "by private link"}`, doc.bill_name, doc.id, now),
    // No name in it, so nothing is left behind if the client is erased.
    notify(orgId, { to: "money", text: `Quote ${numberText("quote", doc.number)} was ${answer}.`, path: `money/documents/${doc.id}` }),
  ]);
}
export async function answerQuote(token: string, input: Input) {
  const opened = await openLink(token);
  if (!opened) throw new Refuse(404, "This link doesn’t work any more. Ask for a new one.");
  await answerPaper(opened.doc, input, { orgId: opened.org_id, today: opened.today });
}
