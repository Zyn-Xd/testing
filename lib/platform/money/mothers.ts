import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { day, email, type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { change } from "./change";
import { todayFor } from "./settings";

/* Mother agencies: who found a model first, and what they are due. It comes out of this agency's side, so a model's own share is never touched. */

const MOST = 200;
export const ROWS = 500;
export type MotherAgency = { id: string; name: string; email: string; phone: string; notes: string };
export type MotherTotals = MotherAgency & { models: number; due: number; paid: number };
export type MotherModel = { id: string; model_id: string; name: string; rate: number; share_of: "fee" | "commission"; from_on: string; until: string | null };
export type MotherEarning = { id: string; document_id: string; number: number; issued_on: string; model: string; description: string; net: number; fee: number; rate: number; share_of: "fee" | "commission"; due: number };

const totals = `SELECT a.id, a.name, a.email, a.phone, a.notes,
  (SELECT count(*) FROM mother_models m WHERE m.agency_id = a.id AND (m.until IS NULL OR m.until >= ?2)) AS models,
  coalesce((SELECT sum(e.due) FROM mother_earnings e WHERE e.org_id = a.org_id AND e.agency_id = a.id), 0) AS due,
  coalesce((SELECT sum(p.amount) FROM mother_payouts p WHERE p.agency_id = a.id), 0) AS paid
  FROM mother_agencies a WHERE a.org_id = ?1`;

export const listMothers = async ({ org }: Pick<Member, "org">) => (await env.DB.prepare(`${totals} ORDER BY a.name, a.id LIMIT ${MOST}`).bind(org.id, todayFor(org)).all<MotherTotals>()).results;

const need = async (orgId: string, id: string) => {
  const found = await env.DB.prepare("SELECT id, name FROM mother_agencies WHERE id = ? AND org_id = ?").bind(id, orgId).first<{ id: string; name: string }>();
  if (!found) throw new Refuse(404, "That agency doesn’t exist.");
  return found;
};

export async function getMother({ org }: Pick<Member, "org">, id: string) {
  await need(org.id, id);
  const [agency, models, earnings, payouts] = await Promise.all([
    env.DB.prepare(`${totals} AND a.id = ?3`).bind(org.id, todayFor(org), id).first<MotherTotals>(),
    env.DB.prepare("SELECT m.id, m.model_id, o.name, m.rate, m.share_of, m.from_on, m.until FROM mother_models m JOIN models o ON o.id = m.model_id WHERE m.org_id = ? AND m.agency_id = ? ORDER BY m.until IS NOT NULL, o.name, m.from_on LIMIT ?").bind(org.id, id, ROWS).all<MotherModel>(),
    env.DB.prepare("SELECT e.id, e.document_id, e.number, e.issued_on, o.name AS model, e.description, e.net, e.fee, e.rate, e.share_of, e.due FROM mother_earnings e JOIN models o ON o.id = e.model_id WHERE e.org_id = ? AND e.agency_id = ? ORDER BY e.issued_on DESC, e.number DESC, e.id LIMIT ?").bind(org.id, id, ROWS).all<MotherEarning>(),
    env.DB.prepare("SELECT id, amount, paid_on, note FROM mother_payouts WHERE org_id = ? AND agency_id = ? ORDER BY paid_on DESC, created_at DESC LIMIT ?").bind(org.id, id, ROWS).all<{ id: string; amount: number; paid_on: string; note: string }>(),
  ]);
  return { agency: agency!, models: models.results, earnings: earnings.results, payouts: payouts.results };
}

const readAgency = (input: Input) => [text(input.name, "The name", 120), email(input.email, "The email address", false), text(input.phone, "The phone number", 40, false), text(input.notes, "The notes", 2000, false)];
export async function addMother(member: Member, input: Input) {
  const values = readAgency(input);
  const count = await env.DB.prepare("SELECT count(*) AS n FROM mother_agencies WHERE org_id = ?").bind(member.org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST) throw new Refuse(409, `You can have up to ${MOST} mother agencies.`);
  const id = newId();
  await change([env.DB.prepare("INSERT INTO mother_agencies (id, org_id, name, email, phone, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, ...values, Date.now()), logged(member, "added a mother agency", values[0], id)]);
  return id;
}
export async function saveMother(member: Member, id: string, input: Input) {
  await need(member.org.id, id);
  const values = readAgency(input);
  await change([env.DB.prepare("UPDATE mother_agencies SET name = ?, email = ?, phone = ?, notes = ? WHERE id = ? AND org_id = ?").bind(...values, id, member.org.id), logged(member, "changed a mother agency", values[0], id)]);
}
/** Only one that was never due anything. Otherwise its record is part of the accounts. */
export async function deleteMother(member: Member, id: string) {
  const { agency } = await getMother(member, id);
  if (agency.due || agency.paid) throw new Refuse(409, "This agency has earned or been paid something, so it stays on record. End its models instead.");
  await change([env.DB.prepare("DELETE FROM mother_agencies WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted a mother agency", agency.name)]);
}

export async function addMotherModel(member: Member, id: string, input: Input) {
  const agency = await need(member.org.id, id);
  const model = await getCore("models", member.org.id, input.model_id);
  const values = [whole(input.rate, "Their share (in hundredths of a percent)", 1, 10_000), oneOf(input.share_of, ["fee", "commission"] as const, "What the share is of"), day(input.from_on, "The first day")];
  await change([
    env.DB.prepare("INSERT INTO mother_models (id, org_id, agency_id, model_id, rate, share_of, from_on) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, agency.id, model.id, ...values),
    logged(member, `linked ${agency.name} as mother agency of`, model.name, model.id),
  ]);
}
/** Gives an agreement its last day. Work invoiced up to then still counts. */
export async function endMotherModel(member: Member, id: string, link: string, input: Input) {
  const found = await env.DB.prepare("SELECT m.from_on, o.id, o.name FROM mother_models m JOIN models o ON o.id = m.model_id WHERE m.id = ? AND m.agency_id = ? AND m.org_id = ?").bind(link, id, member.org.id).first<{ from_on: string; id: string; name: string }>();
  if (!found) throw new Refuse(404, "That agreement doesn’t exist.");
  const until = day(input.until, "The last day") as string;
  if (until < found.from_on) throw new Refuse(400, "The last day is before it began.");
  const due = await env.DB.prepare(`SELECT coalesce((SELECT sum(e.due) FROM mother_earnings e WHERE e.org_id = ?1 AND e.agency_id = ?2 AND NOT (e.model_id = ?3 AND e.issued_on >= ?4 AND e.issued_on > ?5)), 0) - coalesce((SELECT sum(amount) FROM mother_payouts WHERE org_id = ?1 AND agency_id = ?2), 0) AS left`).bind(member.org.id, id, found.id, found.from_on, until).first<{ left: number }>();
  if ((due?.left ?? 0) < 0) throw new Refuse(409, "They’ve already been paid for work after that day. Choose a later one.");
  await change([env.DB.prepare("UPDATE mother_models SET until = ? WHERE id = ? AND org_id = ?").bind(until, link, member.org.id), logged(member, "ended a mother agency’s share of", found.name, found.id)]);
}

export async function payMother(member: Member, id: string, input: Input) {
  const agency = await need(member.org.id, id);
  const on = day(input.paid_on, "The date") as string;
  if (on > todayFor(member.org)) throw new Refuse(400, "The date is in the future. Record money once it has moved.");
  await change([
    env.DB.prepare("INSERT INTO mother_payouts (id, org_id, agency_id, amount, paid_on, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, agency.id, whole(input.amount, "The amount (in pence)", 1, 100_000_000_000), on, text(input.note, "The note", 200, false), Date.now()),
    logged(member, "recorded a payment to a mother agency", agency.name, agency.id),
  ]);
}
export async function deleteMotherPayout(member: Member, id: string, payout: string) {
  const agency = await need(member.org.id, id);
  if (!(await env.DB.prepare("SELECT 1 AS found FROM mother_payouts WHERE id = ? AND agency_id = ? AND org_id = ?").bind(payout, id, member.org.id).first())) throw new Refuse(404, "That payment doesn’t exist.");
  await change([env.DB.prepare("DELETE FROM mother_payouts WHERE id = ? AND org_id = ?").bind(payout, member.org.id), logged(member, "deleted a payment to a mother agency entered by mistake", agency.name, agency.id)]);
}
