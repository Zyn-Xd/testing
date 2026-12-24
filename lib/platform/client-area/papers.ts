import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { ownContracts } from "../contracts/own";
import type { Input } from "../input";
import { answerPaper, readPaper } from "../money/links";
import type { Kind } from "../money/types";
import type { ClientVisit } from "./visit";

/* Quotes, invoices and credit notes in a client's account. Pages and routes check first that the agency lets this person see money. */

// Issued papers stay with a client that was merged into this one, so those are followed here.
const THEIRS = "org_id = ?1 AND state NOT IN ('draft', 'void') AND (client_id = ?2 OR client_id IN (SELECT from_id FROM client_merges WHERE org_id = ?1 AND into_id = ?2))";
export type ClientPaper = { id: string; kind: Kind; state: string; number: number; currency: string; issued_on: string; due_on: string | null; total: number; paid: number; credited: number; balance: number };
const columns = "id, kind, state, number, currency, issued_on, due_on, total";

export const clientPapers = async ({ org_id, client_id }: ClientVisit) =>
  (await env.DB.prepare(
    `SELECT ${columns}, paid, credited, balance FROM money_invoices WHERE ${THEIRS} UNION ALL SELECT ${columns}, 0, 0, 0 FROM money_documents WHERE kind <> 'invoice' AND ${THEIRS} ORDER BY issued_on DESC, number DESC LIMIT 300`,
  ).bind(org_id, client_id).all<ClientPaper>()).results;

/** What still needs something from them: a quote to answer, or an invoice to pay. The nearest day first. */
export const toDealWith = (papers: ClientPaper[], today: string) =>
  papers.filter((one) => (one.kind === "quote" ? one.state === "issued" && (!one.due_on || one.due_on >= today) : one.kind === "invoice" && one.balance > 0)).sort((a, b) => (a.due_on ?? "9").localeCompare(b.due_on ?? "9"));

export async function openClientPaper({ org_id, client_id }: ClientVisit, id: string) {
  const mine = await env.DB.prepare(`SELECT id FROM money_documents WHERE ${THEIRS} AND id = ?3`).bind(org_id, client_id, id).first<{ id: string }>();
  return mine && readPaper(org_id, mine.id);
}
export async function answerClientQuote(visit: ClientVisit, id: string, input: Input) {
  const paper = await openClientPaper(visit, id);
  if (!paper) throw new Refuse(404, "That isn’t here any more. The agency may have cancelled it.");
  await answerPaper(paper.doc, input, { orgId: visit.org_id, today: visit.today, userId: visit.user.id });
}
export const clientContracts = ({ org_id, client_id, user }: ClientVisit) => ownContracts({ about: "client", orgId: org_id, recordId: client_id, userId: user.id });
