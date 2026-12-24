import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import type { SignerStatus, Status } from "../contracts/types";
import { fileBytes, storeFile } from "../files/files";
import type { StoredFile } from "../files/types";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { AccountVisit } from "./visit";

/* Files and contracts in a model's own account. */

export type OwnFile = Pick<StoredFile, "id" | "name" | "kind" | "size" | "expires_on" | "by_model" | "created_at">;
const THEIRS = "org_id = ? AND model_id = ? AND (shared = 1 OR by_model = 1)";
/** Receipts are left out, because they are on the Costs page. */
export const ownFiles = async ({ org_id, model_id }: AccountVisit) =>
  (await env.DB.prepare(`SELECT id, name, kind, size, expires_on, by_model, created_at FROM files WHERE ${THEIRS} AND NOT (by_model = 1 AND money = 1) ORDER BY created_at DESC, id`).bind(org_id, model_id).all<OwnFile>()).results;

export async function openOwnFile({ org_id, model_id }: AccountVisit, id: string) {
  const file = await env.DB.prepare(`SELECT name, type FROM files WHERE ${THEIRS} AND id = ?`).bind(org_id, model_id, id).first<{ name: string; type: string }>();
  if (!file) throw new Refuse(404, "That file isn’t here any more.");
  return { ...file, bytes: await fileBytes(org_id, id) };
}

const history = (visit: AccountVisit, action: string) =>
  env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), visit.org_id, visit.user.id, action, visit.name, visit.model_id, Date.now());

export async function sendFile(visit: AccountVisit, form: FormData) {
  const id = await storeFile({ orgId: visit.org_id, column: "model_id", recordId: visit.model_id, userId: visit.user.id, money: 0, byModel: 1 }, form);
  await env.DB.batch([
    history(visit, "sent the agency a file as"),
    notify(visit.org_id, { to: "write", text: `${visit.name} sent you a file.`, path: `models/${visit.model_id}` }),
  ]);
  return id;
}

/** How long a model can take back something they sent by mistake. After that the agency may be relying on it. */
export const TAKE_BACK = 24 * 3_600_000;
export async function takeBackFile(visit: AccountVisit, id: string) {
  const file = await env.DB.prepare("SELECT created_at FROM files WHERE id = ? AND org_id = ? AND model_id = ? AND by_model = 1 AND money = 0").bind(id, visit.org_id, visit.model_id).first<{ created_at: number }>();
  if (!file) throw new Refuse(404, "Only files you sent can be taken back.");
  if (file.created_at < Date.now() - TAKE_BACK) throw new Refuse(409, "You sent this more than a day ago. Ask your agency to delete it.");
  await env.DB.batch([env.DB.prepare("DELETE FROM files WHERE id = ? AND org_id = ? AND by_model = 1").bind(id, visit.org_id), history(visit, "took back a file they sent as")]);
}

// A contract is theirs when it is about this model and the agency named the address it had invited as a signer.
const SIGNED_BY = `FROM contract_documents d JOIN contract_signers s ON s.document_id = d.id JOIN model_accounts a ON a.model_id = d.model_id AND a.org_id = d.org_id
  WHERE d.org_id = ?1 AND d.model_id = ?2 AND a.user_id = ?3 AND a.invited_as <> '' AND s.email = a.invited_as COLLATE NOCASE AND d.status <> 'draft'`;
export type OwnContract = { id: string; title: string; status: Status; mine: SignerStatus; sign_by: string; ends_on: string | null; sent_at: number };
export const ownContracts = async ({ org_id, model_id, user }: AccountVisit) =>
  (await env.DB.prepare(`SELECT d.id, d.title, d.status, s.status AS mine, d.sign_by, d.ends_on, d.sent_at ${SIGNED_BY} ORDER BY d.sent_at DESC, d.id LIMIT 100`).bind(org_id, model_id, user.id).all<OwnContract>()).results;

/** The exact text they were sent, with who has signed. */
export async function ownContract({ org_id, model_id, user }: AccountVisit, id: string) {
  const doc = await env.DB.prepare(`SELECT d.id, d.title, d.status, d.frozen, d.fingerprint, d.sent_at, d.sign_by, d.completed_at ${SIGNED_BY} AND d.id = ?4 LIMIT 1`).bind(org_id, model_id, user.id, id).first<{ id: string; title: string; status: Status; frozen: string; fingerprint: string; sent_at: number; sign_by: string; completed_at: number | null }>();
  if (!doc) return null;
  const signers = (await env.DB.prepare("SELECT name, part, status, signed_name AS signedName, answered_at AS answeredAt FROM contract_signers WHERE document_id = ? AND org_id = ? ORDER BY position").bind(id, org_id).all<{ name: string; part: string; status: SignerStatus; signedName: string | null; answeredAt: number | null }>()).results;
  return { ...doc, signers };
}
