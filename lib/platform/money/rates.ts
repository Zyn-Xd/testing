import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { type Rate, units } from "./rate-lines";

const MOST = 100;
export const listRates = async (orgId: string) =>
  (await env.DB.prepare("SELECT id, name, unit, price, note FROM money_rates WHERE org_id = ? ORDER BY unit = 'percent', name COLLATE NOCASE, id LIMIT ?").bind(orgId, MOST).all<Rate>()).results;

function readRate(input: Input) {
  const unit = oneOf(input.unit, units, "What it’s for");
  const price = unit === "percent" ? whole(input.price, "The percentage (in hundredths)", 1, 100_000) : whole(input.price, "The price (in pence)", 1, 100_000_000);
  return [text(input.name, "The name", 160), unit, price, text(input.note, "The note", 300, false)] as const;
}
export async function addRate(member: Member, input: Input) {
  const values = readRate(input);
  const id = newId();
  const [added] = await env.DB.batch([
    env.DB.prepare("INSERT INTO money_rates (id, org_id, name, unit, price, note, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT count(*) FROM money_rates WHERE org_id = ?2) < ?8 RETURNING id").bind(id, member.org.id, ...values, Date.now(), MOST),
    env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) SELECT ?1, ?2, ?3, 'added a rate', ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM money_rates WHERE id = ?5)").bind(newId(), member.org.id, member.user.id, values[0], id, Date.now()),
  ]);
  if (!added.results.length) throw new Refuse(409, `You can have up to ${MOST} rates.`);
  return id;
}
const need = async (member: Member, id: string) => {
  const found = await env.DB.prepare("SELECT name FROM money_rates WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ name: string }>();
  if (!found) throw new Refuse(404, "That rate isn’t there any more.");
  return found.name;
};
/** Documents already made keep the price they were made with. */
export async function saveRate(member: Member, id: string, input: Input) {
  await need(member, id);
  const values = readRate(input);
  await env.DB.batch([env.DB.prepare("UPDATE money_rates SET name = ?, unit = ?, price = ?, note = ? WHERE id = ? AND org_id = ?").bind(...values, id, member.org.id), logged(member, "changed a rate", values[0], id)]);
}
export async function deleteRate(member: Member, id: string) {
  const name = await need(member, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM money_rates WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted a rate", name)]);
}
