import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { day, type Input, text, whole } from "../input";
import { getAccess } from "../me/access";
import { tellModel, untell } from "../me/news";
import { moneyText } from "../money";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { change } from "./change";
import { chargesOf } from "./charges";
import { PAGE } from "./documents";
import { todayFor } from "./settings";

/** `ready` is the model's share of invoices the client has settled in full. */
export type ModelTotals = { id: string; name: string; earned: number; ready: number; paid_out: number; charged: number };
/** What is still theirs. Below zero, they have had more than they earned so far. */
export const stillOwed = ({ earned, paid_out, charged }: ModelTotals) => earned - paid_out - charged;
/** How much of that can be paid from money clients have already sent. */
export const readyToPay = ({ earned, ready, paid_out, charged }: ModelTotals) => Math.max(Math.min(ready, earned) - paid_out - charged, 0);
export const totalsOf = `SELECT m.id, m.name,
  coalesce((SELECT sum(e.share) FROM money_earnings e WHERE e.org_id = m.org_id AND e.model_id = m.id), 0) AS earned,
  coalesce((SELECT sum(e.share) FROM money_earnings e JOIN money_invoices i ON i.id = e.document_id WHERE e.org_id = m.org_id AND e.model_id = m.id AND i.balance <= 0), 0) AS ready,
  coalesce((SELECT sum(p.amount) FROM money_payouts p WHERE p.org_id = m.org_id AND p.model_id = m.id), 0) AS paid_out,
  coalesce((SELECT sum(x.amount) FROM money_charges x WHERE x.org_id = m.org_id AND x.model_id = m.id), 0) AS charged
  FROM models m WHERE m.org_id = ?`;

export async function listModelTotals(orgId: string, page: number) {
  const { results } = await env.DB.prepare(`SELECT * FROM (${totalsOf}) WHERE earned <> 0 OR paid_out <> 0 OR charged <> 0 ORDER BY name, id LIMIT ? OFFSET ?`).bind(orgId, PAGE + 1, (page - 1) * PAGE).all<ModelTotals>();
  return { rows: results.slice(0, PAGE), more: results.length > PAGE };
}

export type Earning = { id: string; document_id: string; number: number; issued_on: string; bill_name: string; description: string; net: number; commission: number; fee: number; share: number; settled: number };
export type Payout = { id: string; amount: number; paid_on: string; note: string };
export const STATEMENT_ROWS = 500;

export async function getStatement(orgId: string, modelId: string) {
  const model = await getCore("models", orgId, modelId);
  const [sums, earnings, payouts, charges] = await Promise.all([
    env.DB.prepare(`${totalsOf} AND m.id = ?`).bind(orgId, model.id).first<ModelTotals>(),
    env.DB.prepare("SELECT e.id, e.document_id, e.number, e.issued_on, e.bill_name, e.description, e.net, e.commission, e.fee, e.share, i.balance <= 0 AS settled FROM money_earnings e JOIN money_invoices i ON i.id = e.document_id WHERE e.org_id = ? AND e.model_id = ? ORDER BY e.issued_on DESC, e.number DESC, e.position LIMIT ?").bind(orgId, model.id, STATEMENT_ROWS).all<Earning>(),
    env.DB.prepare("SELECT id, amount, paid_on, note FROM money_payouts WHERE org_id = ? AND model_id = ? ORDER BY paid_on DESC, created_at DESC LIMIT ?").bind(orgId, model.id, STATEMENT_ROWS).all<Payout>(),
    chargesOf(orgId, model.id, STATEMENT_ROWS),
  ]);
  return { model, sums: sums ?? { id: model.id, name: model.name, earned: 0, ready: 0, paid_out: 0, charged: 0 }, earnings: earnings.results, payouts: payouts.results, charges };
}

export async function addPayout(member: Member, input: Input) {
  const model = await getCore("models", member.org.id, input.model_id);
  const paidOn = day(input.paid_on, "The date");
  if (paidOn && paidOn > todayFor(member.org)) throw new Refuse(400, "The date is in the future. Record money once it has moved.");
  const id = newId();
  const { pay } = await getAccess(member.org.id);
  await change([
    env.DB.prepare("INSERT INTO money_payouts (id, org_id, model_id, model_name, amount, paid_on, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, model.id, model.name, whole(input.amount, "The amount (in pence)", 1, 100_000_000_000), paidOn, text(input.note, "The note", 200, false), Date.now()),
    logged(member, "recorded a payment to a model", model.name, model.id),
    // The amount is only news for a model who can see their pay.
    ...(pay ? [tellModel(member.org.id, model.id, `A payment to you was recorded: ${moneyText(input.amount as number, member.org.currency)}`, "pay", id)] : []),
  ]);
  return id;
}
export async function deletePayout(member: Member, id: string) {
  const found = await env.DB.prepare("SELECT model_id, model_name FROM money_payouts WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ model_id: string | null; model_name: string }>();
  if (!found) throw new Refuse(404, "That payment doesn’t exist.");
  await change([
    env.DB.prepare("DELETE FROM money_payouts WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    untell(member.org.id, id),
    logged(member, "deleted a payment to a model entered by mistake", found.model_name, found.model_id ?? undefined),
  ]);
}
