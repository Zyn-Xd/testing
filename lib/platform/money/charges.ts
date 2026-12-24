import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { day, type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { type ChargeKind, chargeKinds } from "./charge-kinds";
import { change } from "./change";
import { todayFor } from "./settings";

export type Charge = { id: string; kind: ChargeKind; what: string; amount: number; charged_on: string };

export const chargesOf = async (orgId: string, modelId: string, most: number) =>
  (await env.DB.prepare("SELECT id, kind, what, amount, charged_on FROM money_charges WHERE org_id = ? AND model_id = ? ORDER BY charged_on DESC, created_at DESC LIMIT ?").bind(orgId, modelId, most).all<Charge>()).results;

/** An advance may be more than a model has earned. That is what it's for. */
export async function addCharge(member: Member, input: Input) {
  const model = await getCore("models", member.org.id, input.model_id);
  const kind = oneOf(input.kind, chargeKinds, "The kind");
  const on = day(input.charged_on, "The date") as string;
  if (on > todayFor(member.org)) throw new Refuse(400, "The date is in the future. Record it once it has happened.");
  const id = newId();
  await change([
    env.DB.prepare("INSERT INTO money_charges (id, org_id, model_id, model_name, kind, what, amount, charged_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, member.org.id, model.id, model.name, kind, text(input.what, "What it was for", 200), whole(input.amount, "The amount (in pence)", 1, 100_000_000_000), on, Date.now()),
    logged(member, kind === "advance" ? "recorded an advance to" : "took a cost off what is owed to", model.name, model.id),
  ]);
  return id;
}
export async function deleteCharge(member: Member, id: string) {
  const found = await env.DB.prepare("SELECT model_id, model_name FROM money_charges WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ model_id: string | null; model_name: string }>();
  if (!found) throw new Refuse(404, "That isn’t there any more.");
  await change([
    env.DB.prepare("DELETE FROM money_charges WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    logged(member, "deleted an advance or cost entered by mistake", found.model_name, found.model_id ?? undefined),
  ]);
}
