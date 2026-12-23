import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, text } from "../input";
import { hashToken, newId } from "../secrets";
import type { Org } from "../types";
import { historyName } from "./access";
import { todayIn } from "./dates";
import { isUnchanged } from "./documents";
import { cleanValue } from "./format";
import { eventIf, isRevision, loggedIf } from "./record";
import type { SignerStatus, Status } from "./types";

/*
 * Everything a person with a private link can see or do. They have no account, so the link is the only check on who
 * they are. They never get emails, notes, other people's reasons, or anything about the workspace besides its name.
 */
type Row = {
  id: string; document_id: string; name: string; status: SignerStatus; opened_at: number | null; answered_at: number | null; signed_name: string | null; position: number;
  title: string; doc_status: Status; frozen: string; fingerprint: string; sign_by: string; in_order: number; fees: number; sent_at: number; completed_at: number | null;
  org_id: string; org_name: string; timezone: string;
};
type OtherRow = { position: number; name: string; part: string; status: SignerStatus; signed_name: string | null; answered_at: number | null };

/** ready: they can sign. The others say why not, or that it's done. */
export type State = "ready" | "turn" | "signed" | "refused" | "cancelled" | "late" | "changed";
export type Signing = {
  state: State; orgName: string; timezone: string; name: string; signBy: string; fingerprint: string; completedAt: number | null; sentAt: number;
  /** Only there when they may read it now. */
  frozen: string | null;
  signers: { name: string; part: string; status: SignerStatus; signedName: string | null; answeredAt: number | null }[];
};

async function find(token: string) {
  const row = /^[0-9a-f]{64}$/.test(token)
    ? await env.DB.prepare(
        `SELECT s.id, s.document_id, s.name, s.status, s.opened_at, s.answered_at, s.signed_name, s.position, s.link_until, d.title, d.status AS doc_status, d.frozen, d.fingerprint, d.sign_by, d.in_order, d.fees, d.sent_at, d.completed_at,
          o.id AS org_id, o.name AS org_name, o.timezone FROM contract_signers s JOIN contract_documents d ON d.id = s.document_id JOIN orgs o ON o.id = s.org_id WHERE s.token_hash = ? AND d.status <> 'draft'`,
      ).bind(await hashToken(token)).first<Row & { link_until: string }>()
    : null;
  if (!row || row.link_until < todayIn(row.timezone)) return null;
  const { results: signers } = await env.DB.prepare("SELECT position, name, part, status, signed_name, answered_at FROM contract_signers WHERE document_id = ? ORDER BY position").bind(row.document_id).all<OtherRow>();
  return { row, signers };
}

async function stateOf(row: Row, signers: OtherRow[]): Promise<State> {
  if (row.doc_status === "cancelled") return "cancelled";
  if (row.doc_status === "declined") return "refused";
  if (!(await isUnchanged(row))) return "changed";
  if (row.status === "signed") return "signed";
  if (row.sign_by < todayIn(row.timezone)) return "late";
  return row.in_order === 1 && signers.some((s) => s.position < row.position && s.status !== "signed") ? "turn" : "ready";
}

/** What a link shows. Null when it never existed, was replaced or turned off, or has run out: the visitor isn't told which. */
export async function getSigning(token: string): Promise<Signing | null> {
  const found = await find(token);
  if (!found) return null;
  const { row, signers } = found;
  const state = await stateOf(row, signers);
  const readable = state === "ready" || state === "turn" || state === "signed";
  return {
    state, orgName: row.org_name, timezone: row.timezone, name: row.name, signBy: row.sign_by, fingerprint: row.fingerprint, completedAt: row.completed_at, sentAt: row.sent_at,
    frozen: readable ? row.frozen : null,
    signers: readable ? signers.map((s) => ({ name: s.name, part: s.part, status: s.status, signedName: s.signed_name, answeredAt: s.answered_at })) : [],
  };
}

const gone = () => new Refuse(404, "This link doesn’t work any more. Ask the person who sent it for a new one.");
const whyNot: Record<Exclude<State, "ready">, string> = {
  turn: "It isn’t your turn yet. Someone else needs to sign first.",
  signed: "You have already signed this contract.",
  refused: "This contract was declined, so it can’t be signed.",
  cancelled: "This contract was cancelled, so it can’t be signed.",
  late: "The last day to sign has passed. Ask the person who sent it for more time.",
  changed: "The text no longer matches what was sent, so it can’t be signed. Tell the person who sent it.",
};
const visitor = (row: Row) => ({ org: { id: row.org_id } as Org, user: { id: null } });

/** Notes the first time a link's page was opened in a browser. */
export async function openSigning(token: string) {
  const found = await find(token);
  if (!found) throw gone();
  const { row } = found;
  const first = "EXISTS (SELECT 1 FROM contract_signers s JOIN contract_documents d ON d.id = s.document_id WHERE s.id = ? AND s.opened_at IS NULL AND d.status = 'sent')";
  if (row.opened_at || row.doc_status !== "sent") return;
  const now = Date.now();
  await env.DB.batch([
    eventIf(row.org_id, row.document_id, "opened", row.name, "", now, first, row.id),
    env.DB.prepare(`UPDATE contract_signers SET opened_at = ? WHERE id = ? AND ${first}`).bind(now, row.id, row.id),
  ]);
}

/**
 * Signs or declines, once. Every rule is in the WHERE, so it holds even when two answers arrive together: still waiting,
 * still sent, in time, in turn, and the text is the very one whose fingerprint was just checked.
 */
async function answer(token: string, input: Input, given: { status: "signed"; signedName: string } | { status: "declined"; reason: string }) {
  const found = await find(token);
  if (!found) throw gone();
  const { row, signers } = found;
  const state = await stateOf(row, signers);
  // Someone further down the list may decline before their turn: there is no point in making the others sign first.
  if (state !== "ready" && !(state === "turn" && given.status === "declined")) throw new Refuse(409, whyNot[state]);
  if (input.fingerprint !== row.fingerprint) throw new Refuse(409, "This page is out of date. Load it again and read the text before you answer.");
  const [mark, now] = [newId(), Date.now()];
  const signing = given.status === "signed";
  const [done] = await env.DB.batch<{ id: string }>([
    env.DB.prepare(
      `UPDATE contract_signers SET status = ?1, signed_name = ?2, reason = ?3, answered_at = ?4, answer_id = ?5, fingerprint = ?6
        WHERE id = ?7 AND token_hash = ?8 AND status = 'waiting' AND link_until >= ?9
        AND EXISTS (SELECT 1 FROM contract_documents d WHERE d.id = contract_signers.document_id AND d.status = 'sent' AND d.sign_by >= ?9 AND d.fingerprint = ?6 AND d.frozen = ?10
          AND (d.in_order = 0 OR ?1 = 'declined' OR NOT EXISTS (SELECT 1 FROM contract_signers b WHERE b.document_id = d.id AND b.position < contract_signers.position AND b.status <> 'signed')))
        RETURNING id`,
    ).bind(given.status, signing ? given.signedName : null, signing ? null : given.reason, now, mark, row.fingerprint, row.id, await hashToken(token), todayIn(row.timezone), row.frozen),
    env.DB.prepare(
      `UPDATE contract_documents SET revision = ?1, updated_at = ?2,
        status = CASE WHEN ?3 = 'declined' THEN 'declined' WHEN EXISTS (SELECT 1 FROM contract_signers w WHERE w.document_id = contract_documents.id AND w.status <> 'signed') THEN 'sent' ELSE 'completed' END,
        completed_at = CASE WHEN ?3 = 'declined' OR EXISTS (SELECT 1 FROM contract_signers w WHERE w.document_id = contract_documents.id AND w.status <> 'signed') THEN NULL ELSE ?2 END
        WHERE id = ?4 AND EXISTS (SELECT 1 FROM contract_signers a WHERE a.id = ?5 AND a.answer_id = ?1)`,
    ).bind(mark, now, given.status, row.document_id, row.id),
    eventIf(row.org_id, row.document_id, given.status, row.name, signing ? `Typed “${given.signedName}” and ticked to agree` : given.reason, now, isRevision, row.document_id, mark),
    eventIf(row.org_id, row.document_id, "completed", row.org_name, "Everyone has signed", now, "EXISTS (SELECT 1 FROM contract_documents WHERE id = ? AND revision = ? AND status = 'completed')", row.document_id, mark),
    loggedIf(visitor(row), signing ? "a signer signed a contract" : "a signer declined a contract", historyName(row.title, row.fees === 1), row.document_id, isRevision, row.document_id, mark),
  ]);
  if (done.results.length) return;
  const again = await find(token);
  if (!again) throw gone();
  const now2 = await stateOf(again.row, again.signers);
  throw new Refuse(409, now2 === "ready" ? "That didn’t work. Load the page again." : whyNot[now2]);
}

export async function sign(token: string, input: Input) {
  const signedName = cleanValue(text(input.name, "Your name", 120));
  if (signedName.length < 2) throw new Refuse(400, "Type your full name.");
  if (input.agree !== true) throw new Refuse(400, "Tick the box to say you agree.");
  await answer(token, input, { status: "signed", signedName });
}
export async function decline(token: string, input: Input) {
  await answer(token, input, { status: "declined", reason: cleanValue(text(input.reason, "The reason", 500)) });
}
