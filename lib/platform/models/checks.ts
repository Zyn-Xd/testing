import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { getCore } from "../core";
import { day, type Input, oneOf, text } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";
import { checkKinds, checkNames, type ModelCheck } from "./check-names";

export const modelChecks = async (orgId: string, modelId: string) =>
  (await env.DB.prepare("SELECT kind, checked_on, until, note, checked_by FROM model_checks WHERE model_id = ? AND org_id = ?").bind(modelId, orgId).all<ModelCheck>()).results;

export async function saveCheck(member: Member, id: string, asked: string, input: Input) {
  const kind = oneOf(asked, checkKinds, "The check");
  const model = await getCore("models", member.org.id, id);
  const on = day(input.checked_on, "The day you checked") as string;
  const until = day(input.until, "The last day it counts", false);
  if (on > todayIn(member.org.timezone)) throw new Refuse(400, "The day you checked hasn’t come yet.");
  if (until && until < on) throw new Refuse(400, "The last day it counts is before the day you checked.");
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO model_checks (model_id, org_id, kind, checked_on, until, note, checked_by) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(model.id, member.org.id, kind, on, until, text(input.note, "The note", 300, false), member.user.name),
    logged(member, `noted a check (${checkNames[kind].toLowerCase()}) for`, model.name, model.id),
  ]);
}
export async function removeCheck(member: Member, id: string, asked: string) {
  const kind = oneOf(asked, checkKinds, "The check");
  const model = await getCore("models", member.org.id, id);
  if (!(await env.DB.prepare("SELECT 1 AS found FROM model_checks WHERE model_id = ? AND org_id = ? AND kind = ?").bind(model.id, member.org.id, kind).first())) throw new Refuse(404, "That check isn’t there.");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM model_checks WHERE model_id = ? AND org_id = ? AND kind = ?").bind(model.id, member.org.id, kind),
    logged(member, `removed a check (${checkNames[kind].toLowerCase()}) from`, model.name, model.id),
  ]);
}
