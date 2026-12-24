import { env } from "../../server/env";
import type { SignerStatus, Status } from "./types";

/*
 * Contracts in the account of a model or of someone at a client. One is theirs to read when it's about that model or client
 * and the agency named the address it had invited as a signer. A changed address in the account opens nothing new.
 */

export type Reader = { about: "model" | "client"; orgId: string; recordId: string; userId: string };
const signedBy = ({ about }: Reader) => `FROM contract_documents d JOIN contract_signers s ON s.document_id = d.id JOIN ${about}_accounts a ON a.${about}_id = d.${about}_id AND a.org_id = d.org_id
  WHERE d.org_id = ?1 AND d.${about}_id = ?2 AND a.user_id = ?3 AND a.invited_as <> '' AND s.email = a.invited_as COLLATE NOCASE AND d.status <> 'draft'`;
export type OwnContract = { id: string; title: string; status: Status; mine: SignerStatus; sign_by: string; ends_on: string | null; sent_at: number };

export const ownContracts = async (reader: Reader) =>
  (await env.DB.prepare(`SELECT d.id, d.title, d.status, s.status AS mine, d.sign_by, d.ends_on, d.sent_at ${signedBy(reader)} ORDER BY d.sent_at DESC, d.id LIMIT 100`).bind(reader.orgId, reader.recordId, reader.userId).all<OwnContract>()).results;

/** The exact text they were sent, with who has signed. */
export async function ownContract(reader: Reader, id: string) {
  const doc = await env.DB.prepare(`SELECT d.id, d.title, d.status, d.frozen, d.fingerprint, d.sent_at, d.sign_by, d.completed_at ${signedBy(reader)} AND d.id = ?4 LIMIT 1`).bind(reader.orgId, reader.recordId, reader.userId, id).first<{ id: string; title: string; status: Status; frozen: string; fingerprint: string; sent_at: number; sign_by: string; completed_at: number | null }>();
  if (!doc) return null;
  const signers = (await env.DB.prepare("SELECT name, part, status, signed_name AS signedName, answered_at AS answeredAt FROM contract_signers WHERE document_id = ? AND org_id = ? ORDER BY position").bind(id, reader.orgId).all<{ name: string; part: string; status: SignerStatus; signedName: string | null; answeredAt: number | null }>()).results;
  return { ...doc, signers };
}
