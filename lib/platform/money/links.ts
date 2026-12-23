import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { hashToken, newId, newToken } from "../secrets";
import type { Member, Org } from "../types";
import { change } from "./change";
import { getDocument } from "./documents";
import { todayFor } from "./settings";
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

/** What someone with a working link may see. Models, commission and payment notes are never read here. */
export async function openLink(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const link = await env.DB.prepare("SELECT l.id, l.document_id, l.org_id, d.kind, o.timezone FROM money_links l JOIN money_documents d ON d.id = l.document_id JOIN orgs o ON o.id = l.org_id WHERE l.hash = ? AND l.cancelled_at IS NULL AND l.expires_at > ?")
    .bind(await hashToken(token), Date.now()).first<{ id: string; document_id: string; org_id: string; kind: string; timezone: string }>();
  if (!link) return null;
  const columns = "id, kind, state, number, currency, bill_name, bill_details, reference, seller, issued_on, due_on, notes, terms, net, tax, total, answered_by, answered_at, version";
  const [doc, lines] = await Promise.all([
    env.DB.prepare(link.kind === "invoice" ? `SELECT ${columns}, paid, credited, balance FROM money_invoices WHERE id = ?` : `SELECT ${columns} FROM money_documents WHERE id = ?`).bind(link.document_id).first<SharedDocument>(),
    env.DB.prepare("SELECT id, description, quantity, unit_price, tax_rate, net, tax FROM money_lines WHERE document_id = ? ORDER BY position").bind(link.document_id).all<PaperLine>(),
  ]);
  return doc && { doc, lines: lines.results, link, today: todayFor({ timezone: link.timezone } as Org) };
}

/** A client's yes or no. The database lets a quote be answered once, however many people press at the same moment. */
export async function answerQuote(token: string, input: Input) {
  const opened = await openLink(token);
  if (!opened) throw new Refuse(404, "This link doesn’t work any more. Ask for a new one.");
  const { doc, link, today } = opened;
  const answer = oneOf(input.answer, ["accepted", "declined"] as const, "The answer");
  const name = text(input.name, "Your name", 80);
  if (doc.kind !== "quote") throw new Refuse(409, "Only a quote can be answered.");
  if (doc.state !== "issued") throw new Refuse(409, "This quote has already been answered or withdrawn.");
  if (doc.due_on && doc.due_on < today) throw new Refuse(409, "This quote has expired. Ask for a new one.");
  const now = Date.now();
  await change([
    env.DB.prepare("UPDATE money_documents SET state = ?, answered_by = ?, answered_at = ?, version = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(answer, name, now, doc.version + 1, now, doc.id, link.org_id),
    env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?)").bind(newId(), link.org_id, `${answer} a quote by private link`, doc.bill_name, doc.id, now),
  ]);
}
