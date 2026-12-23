import { env } from "../../server/env";
import { newId } from "../secrets";
import type { Member } from "../types";
import type { ContractEvent, EventKind } from "./types";

/*
 * Both of these write only if their condition holds. D1 runs a batch in order, as one change, so a line about something
 * is saved exactly when that something happened, even when two requests arrive together.
 * Conditions are written in our own files. Values in them are bound.
 */

/** Like logged(), for a change that might lose a race. */
export const loggedIf = (member: { org: Member["org"]; user: { id: string | null } }, action: string, subject: string, subjectId: string, condition: string, ...values: unknown[]) =>
  env.DB.prepare(`INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE ${condition}`).bind(newId(), member.org.id, member.user.id, action, subject, subjectId, Date.now(), ...values);

/** One line in a contract's own record. */
export const eventIf = (orgId: string, documentId: string, kind: EventKind, who: string, detail: string, at: number, condition: string, ...values: unknown[]) =>
  env.DB.prepare(`INSERT INTO contract_events (org_id, document_id, kind, who, detail, at) SELECT ?, ?, ?, ?, ?, ? WHERE ${condition}`).bind(orgId, documentId, kind, who, detail, at, ...values);

/** True when this very change is the one that was saved: each one gives the contract a new revision. */
export const isRevision = "EXISTS (SELECT 1 FROM contract_documents WHERE id = ? AND revision = ?)";

const MOST_EVENTS = 300;
/** Newest last. Only the latest are kept in view when someone has made hundreds of links. */
export const listEvents = async (orgId: string, documentId: string) =>
  (await env.DB.prepare("SELECT id, kind, who, detail, at FROM contract_events WHERE document_id = ? AND org_id = ? ORDER BY id DESC LIMIT ?").bind(documentId, orgId, MOST_EVENTS).all<ContractEvent>()).results.reverse();
