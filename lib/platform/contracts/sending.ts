import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { day, type Input, text } from "../input";
import { hashToken, newId, newToken } from "../secrets";
import type { Member } from "../types";
import { historyName } from "./access";
import { addDays, dayText, todayIn } from "./dates";
import { getDocument } from "./documents";
import { blankLabel, cleanValue, emptyBlanks, finalText } from "./format";
import { eventIf, isRevision, loggedIf } from "./record";
import type { SignerLink } from "./types";

const stale = () => new Refuse(409, "This contract changed while you were looking at it. Load the page again to see the latest.");
/** After the last day to sign, a link can still be used to read and print for this long. */
const READING_DAYS = 30;
const linkPath = (token: string) => `/s/contracts/${token}`;

function readSignBy(member: Member, value: unknown) {
  const signBy = day(value, "The last day to sign") as string;
  const today = todayIn(member.org.timezone);
  if (signBy < today) throw new Refuse(400, "The last day to sign has already passed.");
  if (signBy > addDays(today, 365)) throw new Refuse(400, "The last day to sign can be up to a year from now.");
  return signBy;
}

/** Freezes the text, takes its fingerprint and makes a private link for each signer. The links are only given out here. */
export async function sendDocument(member: Member, id: string, input: Input): Promise<{ links: SignerLink[] }> {
  const doc = await getDocument(member, id);
  if (doc.status !== "draft") throw new Refuse(409, "This contract has already been sent.");
  if (input.revision !== doc.revision) throw stale();
  const signBy = readSignBy(member, input.signBy);
  if (!doc.signers.length) throw new Refuse(400, "Add someone to sign first.");
  const empty = emptyBlanks(doc.body, doc.values);
  if (empty.length) throw new Refuse(400, `Fill in ${empty.length === 1 ? "this blank" : "these blanks"} first: ${empty.map(blankLabel).join(", ")}.`);
  const frozen = finalText(doc.title, doc.body, doc.values);
  const fingerprint = await hashToken(frozen);
  const [revision, now] = [newId(), Date.now()];
  const tokens = await Promise.all(doc.signers.map(async ({ id: signer, name }) => {
    const token = newToken();
    return { id: signer, name, path: linkPath(token), hash: await hashToken(token) };
  }));
  const [sent] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("UPDATE contract_documents SET status = 'sent', frozen = ?, fingerprint = ?, sign_by = ?, sent_at = ?, updated_at = ?, revision = ? WHERE id = ? AND org_id = ? AND status = 'draft' AND revision = ? RETURNING id")
      .bind(frozen, fingerprint, signBy, now, now, revision, id, member.org.id, doc.revision),
    ...tokens.map((t) => env.DB.prepare(`UPDATE contract_signers SET token_hash = ?, link_until = ? WHERE id = ? AND document_id = ? AND ${isRevision}`).bind(t.hash, addDays(signBy, READING_DAYS), t.id, id, id, revision)),
    eventIf(member.org.id, id, "sent", member.user.name, `To ${doc.signers.map((s) => s.name).join(", ")}. Sign by ${dayText(signBy)}`, now, isRevision, id, revision),
    loggedIf(member, "sent a contract to be signed", historyName(doc.title, doc.fees), id, isRevision, id, revision),
  ]);
  if (!sent.results.length) throw stale();
  return { links: tokens.map(({ id: signer, name, path }) => ({ id: signer, name, path })) };
}

export async function cancelDocument(member: Member, id: string, input: Input) {
  const doc = await getDocument(member, id);
  const why = cleanValue(text(input.reason, "The reason", 300, false));
  const [revision, now] = [newId(), Date.now()];
  const [done] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("UPDATE contract_documents SET status = 'cancelled', updated_at = ?, revision = ? WHERE id = ? AND org_id = ? AND status = 'sent' RETURNING id").bind(now, revision, id, member.org.id),
    eventIf(member.org.id, id, "cancelled", member.user.name, why, now, isRevision, id, revision),
    loggedIf(member, "cancelled a contract", historyName(doc.title, doc.fees), id, isRevision, id, revision),
  ]);
  if (!done.results.length) throw new Refuse(409, "Only a contract that is still waiting for signatures can be cancelled.");
}

/** Gives everyone a new last day to sign. The text isn't touched. */
export async function extendDocument(member: Member, id: string, input: Input) {
  const doc = await getDocument(member, id);
  const signBy = readSignBy(member, input.signBy);
  const [revision, now] = [newId(), Date.now()];
  const [done] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("UPDATE contract_documents SET sign_by = ?, updated_at = ?, revision = ? WHERE id = ? AND org_id = ? AND status = 'sent' RETURNING id").bind(signBy, now, revision, id, member.org.id),
    env.DB.prepare(`UPDATE contract_signers SET link_until = ? WHERE document_id = ? AND org_id = ? AND token_hash IS NOT NULL AND ${isRevision}`).bind(addDays(signBy, READING_DAYS), id, member.org.id, id, revision),
    eventIf(member.org.id, id, "extended", member.user.name, `Sign by ${dayText(signBy)}`, now, isRevision, id, revision),
    loggedIf(member, "changed the signing date of a contract", historyName(doc.title, doc.fees), id, isRevision, id, revision),
  ]);
  if (!done.results.length) throw new Refuse(409, "Only a contract that is still waiting for signatures can get a new date.");
}

const hasHash = "EXISTS (SELECT 1 FROM contract_signers WHERE id = ? AND token_hash = ?)";
async function getSigner(member: Member, id: string, signerId: string) {
  const doc = await getDocument(member, id);
  const signer = doc.signers.find((s) => s.id === signerId);
  if (!signer) throw new Refuse(404, "That signer doesn’t exist.");
  return { doc, signer };
}

/** A new private link for one signer. The one they had stops working. */
export async function newLink(member: Member, id: string, signerId: string): Promise<SignerLink> {
  const { doc, signer } = await getSigner(member, id, signerId);
  const token = newToken();
  const [hash, today, now] = [await hashToken(token), todayIn(member.org.timezone), Date.now()];
  const until = addDays(doc.signBy && doc.signBy > today ? doc.signBy : today, READING_DAYS);
  const [made] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("UPDATE contract_signers SET token_hash = ?, link_until = ? WHERE id = ? AND document_id = ? AND org_id = ? AND EXISTS (SELECT 1 FROM contract_documents d WHERE d.id = contract_signers.document_id AND d.status IN ('sent', 'completed')) RETURNING id").bind(hash, until, signer.id, id, member.org.id),
    eventIf(member.org.id, id, "new_link", member.user.name, `For ${signer.name}`, now, hasHash, signer.id, hash),
    loggedIf(member, "made a new signing link for a contract", historyName(doc.title, doc.fees), id, hasHash, signer.id, hash),
  ]);
  if (!made.results.length) throw new Refuse(409, "Links only work while a contract is waiting for signatures or fully signed.");
  return { id: signer.id, name: signer.name, path: linkPath(token) };
}

export async function turnOffLink(member: Member, id: string, signerId: string) {
  const { doc, signer } = await getSigner(member, id, signerId);
  const hadLink = "EXISTS (SELECT 1 FROM contract_signers WHERE id = ? AND token_hash IS NOT NULL)";
  await env.DB.batch([
    eventIf(member.org.id, id, "link_off", member.user.name, `For ${signer.name}`, Date.now(), hadLink, signer.id),
    loggedIf(member, "turned off a signing link for a contract", historyName(doc.title, doc.fees), id, hadLink, signer.id),
    env.DB.prepare("UPDATE contract_signers SET token_hash = NULL, link_until = NULL WHERE id = ? AND document_id = ? AND org_id = ?").bind(signer.id, id, member.org.id),
  ]);
}
