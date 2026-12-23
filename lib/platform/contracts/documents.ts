import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { day, email, type Input, items, object, text } from "../input";
import { logged } from "../orgs";
import { hashToken, newId } from "../secrets";
import type { Member } from "../types";
import { feesOk, historyName, likeText, needFees, type Search } from "./access";
import { addDays, todayIn } from "./dates";
import { fillKnown, known } from "./fill";
import { cleanValue, finalText, hasFees, isFeeBlank, type Values } from "./format";
import { eventIf, isRevision, loggedIf } from "./record";
import { getTemplate, readBody } from "./templates";
import { type ContractDocument, type DocumentLine, MOST_BLANKS, MOST_SIGNERS, PAGE, type Signer, type SignerStatus, type Status } from "./types";

const MOST_FINAL = 200_000;
const missing = () => new Refuse(404, "That contract doesn’t exist.");
const stale = () => new Refuse(409, "Someone else changed this contract. Load the page again to see the latest.");

type Row = {
  id: string; title: string; status: Status; body: string; vals: string; fees: number; in_order: number; sign_by: string | null; ends_on: string | null; revision: string;
  client_id: string | null; client: string | null; model_id: string | null; model: string | null; job_id: string | null; job: string | null;
  template_id: string | null; template: string | null; template_version: number; starter: number; copied_from: string | null;
  frozen: string | null; fingerprint: string | null; created_at: number; sent_at: number | null; completed_at: number | null;
};
type SignerRow = { id: string; name: string; email: string; part: string; status: SignerStatus; opened_at: number | null; answered_at: number | null; signed_name: string | null; reason: string | null; has_link: number };
const named = (id: string | null, name: string | null) => (id && name !== null ? { id, name } : null);

/** One contract, if it is in this workspace and this person may see it. Contracts with fees look like they don't exist to anyone else. */
export async function getDocument(member: Member, id: unknown): Promise<ContractDocument> {
  const row = await env.DB.prepare(
    `SELECT d.id, d.title, d.status, d.body, d.vals, d.fees, d.in_order, d.sign_by, d.ends_on, d.revision, d.client_id, c.name AS client, d.model_id, m.name AS model, d.job_id, j.title AS job,
      d.template_id, t.name AS template, d.template_version, coalesce(t.starter, 0) AS starter, d.copied_from, d.frozen, d.fingerprint, d.created_at, d.sent_at, d.completed_at
      FROM contract_documents d LEFT JOIN clients c ON c.id = d.client_id AND c.org_id = d.org_id LEFT JOIN models m ON m.id = d.model_id AND m.org_id = d.org_id
      LEFT JOIN jobs j ON j.id = d.job_id AND j.org_id = d.org_id LEFT JOIN contract_templates t ON t.id = d.template_id AND t.org_id = d.org_id
      WHERE d.id = ? AND d.org_id = ? AND (d.fees = 0 OR ? = 1)`,
  ).bind(typeof id === "string" ? id : "", member.org.id, feesOk(member)).first<Row>();
  if (!row) throw missing();
  const { results } = await env.DB.prepare("SELECT id, name, email, part, status, opened_at, answered_at, signed_name, reason, token_hash IS NOT NULL AS has_link FROM contract_signers WHERE document_id = ? AND org_id = ? ORDER BY position").bind(row.id, member.org.id).all<SignerRow>();
  return {
    id: row.id, title: row.title, status: row.status, body: row.body, values: JSON.parse(row.vals) as Values, fees: row.fees === 1, inOrder: row.in_order === 1, signBy: row.sign_by, endsOn: row.ends_on, revision: row.revision,
    client: named(row.client_id, row.client), model: named(row.model_id, row.model), job: named(row.job_id, row.job),
    template: row.template_id && row.template !== null ? { id: row.template_id, name: row.template, version: row.template_version, starter: row.starter === 1 } : null,
    copiedFrom: row.copied_from, frozen: row.frozen, fingerprint: row.fingerprint, createdAt: row.created_at, sentAt: row.sent_at, completedAt: row.completed_at,
    signers: results.map((s): Signer => ({ id: s.id, name: s.name, email: s.email, part: s.part, status: s.status, openedAt: s.opened_at, answeredAt: s.answered_at, signedName: s.signed_name, reason: s.reason, hasLink: s.has_link === 1 })),
  };
}
/** Whether the text is still exactly what was sent. */
export const isUnchanged = async (doc: { frozen: string | null; fingerprint: string | null }) => doc.frozen !== null && (await hashToken(doc.frozen)) === doc.fingerprint;

/* Lists */
type LineRow = { id: string; title: string; status: Status; fees: number; client: string | null; model: string | null; sign_by: string | null; ends_on: string | null; signed: number; signers: number; updated_at: number };
const lineColumns = `d.id, d.title, d.status, d.fees, c.name AS client, m.name AS model, d.sign_by, d.ends_on, d.updated_at,
  (SELECT count(*) FROM contract_signers s WHERE s.document_id = d.id) AS signers, (SELECT count(*) FROM contract_signers s WHERE s.document_id = d.id AND s.status = 'signed') AS signed
  FROM contract_documents d LEFT JOIN clients c ON c.id = d.client_id AND c.org_id = d.org_id LEFT JOIN models m ON m.id = d.model_id AND m.org_id = d.org_id`;
const line = (r: LineRow): DocumentLine => ({ id: r.id, title: r.title, status: r.status, fees: r.fees === 1, client: r.client, model: r.model, signBy: r.sign_by, endsOn: r.ends_on, signed: r.signed, signers: r.signers, updatedAt: r.updated_at });

const matching = (member: Member, { status, search, client, model, job }: Search, limit: number, from: number) =>
  env.DB.prepare(
    `SELECT ${lineColumns} WHERE d.org_id = ?1 AND (d.fees = 0 OR ?2 = 1)
      AND (?3 = 'all' OR d.status = ?3 OR (?3 = 'late' AND d.status = 'sent' AND d.sign_by < ?4))
      AND (?5 = '' OR d.client_id = ?5) AND (?6 = '' OR d.model_id = ?6) AND (?7 = '' OR d.job_id = ?7)
      AND (d.title LIKE ?8 ESCAPE '\\' OR c.name LIKE ?8 ESCAPE '\\' OR m.name LIKE ?8 ESCAPE '\\')
      ORDER BY d.updated_at DESC, d.id LIMIT ?9 OFFSET ?10`,
  ).bind(member.org.id, feesOk(member), status, todayIn(member.org.timezone), client, model, job, likeText(search), limit, from).all<LineRow>();

export async function listDocuments(member: Member, search: Search) {
  const { results } = await matching(member, search, PAGE + 1, (search.page - 1) * PAGE);
  return { documents: results.slice(0, PAGE).map(line), more: results.length > PAGE };
}
/** Every contract that matches, for a spreadsheet. Those with fees are left out for people who can't see them, as in the list. */
export const everyDocument = async (member: Member, search: Search) => (await matching(member, search, 10_000, 0)).results.map(line);

/** Signed contracts that end soon, or contracts still waiting whose signing date is near or gone. Soonest first. */
export async function endingSoon(member: Member, kind: "contracts" | "signing", days: number, page = 1) {
  const today = todayIn(member.org.timezone);
  const rule = kind === "contracts" ? "d.status = 'completed' AND d.ends_on BETWEEN ?3 AND ?4 ORDER BY d.ends_on, d.id" : "d.status = 'sent' AND ?3 = ?3 AND d.sign_by <= ?4 ORDER BY d.sign_by, d.id";
  const { results } = await env.DB.prepare(`SELECT ${lineColumns} WHERE d.org_id = ?1 AND (d.fees = 0 OR ?2 = 1) AND ${rule} LIMIT ?5 OFFSET ?6`)
    .bind(member.org.id, feesOk(member), today, addDays(today, days), PAGE + 1, (page - 1) * PAGE)
    .all<LineRow>();
  return { documents: results.slice(0, PAGE).map(line), more: results.length > PAGE };
}

/* Drafts */
type NewSigner = { name: string; email: string; part: string };
const readSigners = (value: unknown): NewSigner[] =>
  items(value, "signers", MOST_SIGNERS).map((item) => {
    const one = object(item);
    return { name: cleanValue(text(one.name, "A signer’s name", 120)), email: email(one.email, "A signer’s email", false), part: cleanValue(text(one.part, "What a signer signs as", 60, false)) };
  });

function readValues(member: Member, value: unknown): Values {
  const sent = Object.entries(object(value));
  if (sent.length > MOST_BLANKS * 2) throw new Refuse(400, "There are too many blanks.");
  return Object.fromEntries(sent.flatMap(([name, found]) => {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(name)) throw new Refuse(400, "One of the blanks has a name that can’t be used.");
    const clean = cleanValue(text(found, `“${name}”`, 500, false));
    if (clean && isFeeBlank(name)) needFees(member, "Only people who can see fees can fill in a fee.");
    return clean ? [[name, clean]] : [];
  }));
}

const checkLength = (title: string, body: string, values: Values) => {
  if (finalText(title, body, values).length > MOST_FINAL) throw new Refuse(400, "With its blanks filled in, the text is too long.");
};
const addSigners = (orgId: string, documentId: string, revision: string, people: NewSigner[]) =>
  people.map((person, i) =>
    env.DB.prepare(`INSERT INTO contract_signers (id, org_id, document_id, position, name, email, part) SELECT ?, ?, ?, ?, ?, ?, ? WHERE ${isRevision}`).bind(newId(), orgId, documentId, i + 1, person.name, person.email, person.part, documentId, revision),
  );

/** The records a contract is about. A booking brings its own client, and can't be paired with another. */
async function pickRecords(member: Member, input: Input) {
  const pick = async <T extends "clients" | "models" | "jobs">(table: T, id: unknown) => (id ? getCore(table, member.org.id, id) : null);
  const [model, job, picked] = await Promise.all([pick("models", input.modelId), pick("jobs", input.jobId), pick("clients", input.clientId)]);
  if (picked && job?.client_id && job.client_id !== picked.id) throw new Refuse(400, "That booking is for a different client.");
  const client = picked ?? (await pick("clients", job?.client_id));
  return { model, client, ids: { client: client?.id ?? null, model: model?.id ?? null, job: job?.id ?? null } };
}

/** Makes a draft from a template, with its blanks filled from the client, model and job. */
export async function createDocument(member: Member, input: Input) {
  const template = await getTemplate(member, input.templateId);
  if (template.archived) throw new Refuse(409, "That template has been put away. Bring it back to use it.");
  const { model, client, ids } = await pickRecords(member, input);
  const endsOn = day(input.endsOn, "The end date", false);
  const values = await fillKnown(member, template.body, {}, ids, endsOn);
  const fees = template.fees || hasFees(template.body, values);
  const title = cleanValue(text(input.title, "The title", 160, false)) || [template.name, model?.name ?? client?.name].filter(Boolean).join(" – ").slice(0, 160);
  const people = [model && { name: model.name, email: model.email, part: "Model" }, client && { name: client.name, email: client.email, part: "Client" }].filter((p) => p !== null);
  checkLength(title, template.body, values);
  const [id, revision, now] = [newId(), newId(), Date.now()];
  await env.DB.batch([
    env.DB.prepare("INSERT INTO contract_documents (id, org_id, title, template_id, template_version, client_id, model_id, job_id, body, vals, fees, ends_on, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, member.org.id, title, template.id, template.version, ids.client, ids.model, ids.job, template.body, JSON.stringify(values), fees ? 1 : 0, endsOn, revision, now, now),
    ...addSigners(member.org.id, id, revision, people),
    eventIf(member.org.id, id, "created", member.user.name, `From “${template.name}”, version ${template.version}`, now, "1"),
    logged(member, "drafted a contract", historyName(title, fees), id),
  ]);
  return { id };
}

const needDraft = (doc: ContractDocument) => {
  if (doc.status !== "draft") throw new Refuse(409, "This contract has been sent, so it can’t be changed. Copy it as a new one instead.");
};
const ownIds = (doc: ContractDocument) => ({ client: doc.client?.id ?? null, model: doc.model?.id ?? null, job: doc.job?.id ?? null });

export async function saveDocument(member: Member, id: string, input: Input) {
  const doc = await getDocument(member, id);
  needDraft(doc);
  if (input.revision !== doc.revision) throw stale();
  const title = cleanValue(text(input.title, "The title", 160));
  const body = readBody(input.body);
  const endsOn = day(input.endsOn, "The end date", false);
  const people = readSigners(input.signers);
  const values = await fillKnown(member, body, readValues(member, input.values), ownIds(doc), endsOn);
  if (input.fees === true) needFees(member, "Only people who can see fees can mark a contract as containing them.");
  // A filled fee blank always counts, whatever the setting says.
  const fees = input.fees === true || hasFees(body, values);
  checkLength(title, body, values);
  const [revision, now] = [newId(), Date.now()];
  const [saved] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("UPDATE contract_documents SET title = ?, body = ?, vals = ?, fees = ?, in_order = ?, ends_on = ?, revision = ?, updated_at = ? WHERE id = ? AND org_id = ? AND status = 'draft' AND revision = ? RETURNING id")
      .bind(title, body, JSON.stringify(values), fees ? 1 : 0, input.inOrder === true ? 1 : 0, endsOn, revision, now, id, member.org.id, doc.revision),
    env.DB.prepare(`DELETE FROM contract_signers WHERE document_id = ? AND org_id = ? AND ${isRevision}`).bind(id, member.org.id, id, revision),
    ...addSigners(member.org.id, id, revision, people),
  ]);
  if (!saved.results.length) throw stale();
  return getDocument(member, id);
}

/**
 * Changes the client, model or booking of a draft. Blanks that still say what the old records gave them follow the new ones;
 * anything typed by hand stays. The signers stay too, because they may not be the client or model at all.
 */
export async function changeAbout(member: Member, id: string, input: Input) {
  const doc = await getDocument(member, id);
  needDraft(doc);
  if (input.revision !== doc.revision) throw stale();
  const { ids } = await pickRecords(member, input);
  const before = await known(member, ownIds(doc), doc.endsOn);
  const typed = Object.fromEntries(Object.entries(doc.values).filter(([name, value]) => before[name] !== value));
  const values = await fillKnown(member, doc.body, typed, ids, doc.endsOn);
  const fees = doc.fees || hasFees(doc.body, values);
  checkLength(doc.title, doc.body, values);
  const [revision, now] = [newId(), Date.now()];
  const [saved] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("UPDATE contract_documents SET client_id = ?, model_id = ?, job_id = ?, vals = ?, fees = ?, revision = ?, updated_at = ? WHERE id = ? AND org_id = ? AND status = 'draft' AND revision = ? RETURNING id")
      .bind(ids.client, ids.model, ids.job, JSON.stringify(values), fees ? 1 : 0, revision, now, id, member.org.id, doc.revision),
    loggedIf(member, "changed who a contract is about", historyName(doc.title, fees), id, isRevision, id, revision),
  ]);
  if (!saved.results.length) throw stale();
  return getDocument(member, id);
}

export async function deleteDraft(member: Member, id: string) {
  const doc = await getDocument(member, id);
  if (doc.status !== "draft") throw new Refuse(409, "Only drafts can be deleted. Cancel this contract instead.");
  await env.DB.batch([
    loggedIf(member, "deleted a draft contract", historyName(doc.title, doc.fees), id, "EXISTS (SELECT 1 FROM contract_documents WHERE id = ? AND status = 'draft')", id),
    env.DB.prepare("DELETE FROM contract_documents WHERE id = ? AND org_id = ? AND status = 'draft'").bind(id, member.org.id),
  ]);
}

/** A new draft with the same text, blanks and signers. Nobody has signed it, and it has no links. */
export async function copyDocument(member: Member, id: string) {
  const doc = await getDocument(member, id);
  const [copy, revision, now] = [newId(), newId(), Date.now()];
  const title = `${doc.title} (copy)`.slice(0, 160);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO contract_documents (id, org_id, title, template_id, template_version, copied_from, client_id, model_id, job_id, body, vals, fees, in_order, ends_on, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(copy, member.org.id, title, doc.template?.id ?? null, doc.template?.version ?? null, doc.id, doc.client?.id ?? null, doc.model?.id ?? null, doc.job?.id ?? null, doc.body, JSON.stringify(doc.values), doc.fees ? 1 : 0, doc.inOrder ? 1 : 0, doc.endsOn, revision, now, now),
    ...addSigners(member.org.id, copy, revision, doc.signers),
    eventIf(member.org.id, copy, "created", member.user.name, "Copied from another contract", now, "1"),
    eventIf(member.org.id, doc.id, "copied", member.user.name, "", now, "1"),
    logged(member, "copied a contract", historyName(doc.title, doc.fees), copy),
  ]);
  return { id: copy };
}

/** Turns the fees setting on or off after sending. Turning it on hides the contract from people who can't see fees. */
export async function setFees(member: Member, id: string, on: boolean) {
  needFees(member);
  const doc = await getDocument(member, id);
  if (doc.status === "draft") throw new Refuse(409, "Change this setting in the draft itself.");
  if (!on && hasFees(doc.body, doc.values)) throw new Refuse(409, "This contract has a fee filled in, so the setting stays on.");
  const fees = on ? 1 : 0;
  await env.DB.batch([
    loggedIf(member, on ? "marked a contract as containing fees" : "marked a contract as not containing fees", historyName(doc.title, true), id, "EXISTS (SELECT 1 FROM contract_documents WHERE id = ? AND fees <> ?)", id, fees),
    env.DB.prepare("UPDATE contract_documents SET fees = ? WHERE id = ? AND org_id = ? AND status <> 'draft'").bind(fees, id, member.org.id),
  ]);
}
