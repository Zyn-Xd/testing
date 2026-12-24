import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { needBranch } from "../branches";
import { getCore } from "../core";
import { type Input, text } from "../input";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import { mustHaveChanged, save } from "../team/save";
import type { Member } from "../types";
import { readSpec, specDays, specQuery, type Spec } from "./spec";
import { todayIn } from "../bookings/days";

/* Reports people save. Each is their own until they share it, and always opens with the rights of whoever opens it. */

const MOST = { mine: 50, shared: 100 };
type Row = { id: string; user_id: string | null; by: string | null; name: string; query: string; client_id: string | null; model_id: string | null; branch_id: string | null; shared: 0 | 1; updated_at: number };
export type OwnReport = Pick<Row, "id" | "name" | "by" | "shared" | "updated_at"> & { spec: Spec; partly: boolean; mine: boolean; mayChange: boolean };

const SEEN = "r.org_id = ?1 AND (r.shared = 1 OR r.user_id = ?2)";
const FROM = `SELECT r.id, r.user_id, u.name AS by, r.name, r.query, r.client_id, r.model_id, r.branch_id, r.shared, r.updated_at FROM own_reports r LEFT JOIN users u ON u.id = r.user_id WHERE ${SEEN}`;

/** Null for a report that is about amounts, when the person can't see any: they aren't told that it exists. */
function open(member: Member, row: Row): OwnReport | null {
  const params = new URLSearchParams(row.query);
  for (const [name, value] of [["client", row.client_id], ["model", row.model_id], ["branch", row.branch_id]] as const) if (value) params.set(name, value);
  const read = readSpec(params, can(member.role, "money"));
  const mine = row.user_id === member.user.id;
  return read && { id: row.id, name: row.name, by: row.by, shared: row.shared, updated_at: row.updated_at, ...read, mine, mayChange: can(member.role, "write") && (mine || can(member.role, "manage")) };
}

export async function listOwn(member: Member) {
  const { results } = await env.DB.prepare(`${FROM} ORDER BY r.name COLLATE NOCASE, r.id LIMIT ${MOST.mine + MOST.shared}`).bind(member.org.id, member.user.id).all<Row>();
  return results.flatMap((row) => open(member, row) ?? []);
}
export async function getOwn(member: Member, id: string) {
  const row = await env.DB.prepare(`${FROM} AND r.id = ?3`).bind(member.org.id, member.user.id, id).first<Row>();
  const report = row && open(member, row);
  if (!report) throw new Refuse(404, "That report doesn’t exist.");
  return report;
}

/** What to save, after checking that everything it points at is in this workspace. */
async function read(member: Member, input: Input) {
  const name = text(input.name, "The name", 80);
  const found = readSpec(new URLSearchParams(text(input.query, "The report", 3000)), can(member.role, "money"));
  if (!found) throw new Refuse(400, "That report can’t be made.");
  const { spec } = found;
  specDays(spec, todayIn(member.org.timezone)); // Refuses days that wouldn't open.
  if (spec.client) await getCore("clients", member.org.id, spec.client);
  if (spec.model) await getCore("models", member.org.id, spec.model);
  const none = spec.branch === "none";
  if (spec.branch && !none) await needBranch(member.org.id, spec.branch);
  return [name, specQuery(spec, none ? ["client", "model"] : ["client", "model", "branch"]), spec.client || null, spec.model || null, none ? null : spec.branch || null, input.shared === true || input.shared === "on" ? 1 : 0] as const;
}
/** The history says that a report was shared, not its name, which may be a person's. */
const told = (member: Member, id: string, shared: number) => (shared ? [logged(member, "shared a report with the team", "", id)] : []);

export async function addOwn(member: Member, input: Input) {
  const values = await read(member, input);
  const [id, now] = [newId(), Date.now()];
  await save([
    env.DB.prepare(
      `INSERT INTO own_reports (id, org_id, user_id, name, query, client_id, model_id, branch_id, shared, created_at, updated_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10
       WHERE CASE ?9 WHEN 1 THEN (SELECT count(*) FROM own_reports WHERE org_id = ?2 AND shared = 1) < ${MOST.shared} ELSE (SELECT count(*) FROM own_reports WHERE org_id = ?2 AND user_id = ?3 AND shared = 0) < ${MOST.mine} END`,
    ).bind(id, member.org.id, member.user.id, ...values, now),
    mustHaveChanged(),
    ...told(member, id, values[5]),
  ], `You can save up to ${MOST.mine} reports of your own, and a team can share ${MOST.shared}. Delete one first.`);
  return id;
}
async function needMine(member: Member, id: string) {
  const report = await getOwn(member, id);
  if (!report.mayChange) throw new Refuse(403, "Only the person who made this report, an owner or a manager can change it.");
  return report;
}
export async function changeOwn(member: Member, id: string, input: Input) {
  const before = await needMine(member, id);
  const values = await read(member, input);
  // Someone else's shared report can't be made private: it would vanish from them both.
  if (!before.mine && !values[5]) throw new Refuse(409, "Only the person who made it can stop sharing it.");
  await save([
    env.DB.prepare("UPDATE own_reports SET name = ?, query = ?, client_id = ?, model_id = ?, branch_id = ?, shared = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(...values, Date.now(), id, member.org.id),
    mustHaveChanged(),
    ...(before.shared ? [] : told(member, id, values[5])),
  ]);
}
export async function removeOwn(member: Member, id: string) {
  const report = await needMine(member, id);
  await save([
    env.DB.prepare("DELETE FROM own_reports WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    mustHaveChanged(),
    ...(report.shared ? [logged(member, "deleted a shared report", "", id)] : []),
  ]);
}

/** Every tag and skill in use, for the filter. */
export const labelsIn = async (orgId: string, of: "models" | "clients") =>
  (await env.DB.prepare(of === "clients" ? "SELECT DISTINCT tag AS label FROM client_tags WHERE org_id = ? ORDER BY tag LIMIT 500" : "SELECT DISTINCT label FROM model_labels WHERE org_id = ? ORDER BY label LIMIT 500").bind(orgId).all<{ label: string }>()).results.map(({ label }) => label);

/** The words for a report's filters. A record that has gone is named as such, so an empty report explains itself. */
export async function filterWords(orgId: string, spec: Spec) {
  const [client, model, branch] = await env.DB.batch<{ name: string }>([
    env.DB.prepare("SELECT name FROM clients WHERE org_id = ? AND id = ?").bind(orgId, spec.client),
    env.DB.prepare("SELECT name FROM models WHERE org_id = ? AND id = ?").bind(orgId, spec.model),
    env.DB.prepare("SELECT name FROM branches WHERE org_id = ? AND id = ?").bind(orgId, spec.branch),
  ]);
  const gone = (what: string) => `a ${what} that isn’t here any more`;
  return [
    spec.client && `for ${client.results[0]?.name ?? gone("client")}`,
    spec.model && `with ${model.results[0]?.name ?? gone("model")}`,
    spec.branch && (spec.branch === "none" ? "without a branch" : `in ${branch.results[0]?.name ?? gone("branch")}`),
    spec.label && `marked “${spec.label}”`,
  ].filter(Boolean).join(", ");
}
