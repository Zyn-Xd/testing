import { env } from "../server/env";
import { Refuse } from "../server/http";
import { todayIn } from "./bookings/days";
import { getCore } from "./core";
import { type Input, text } from "./input";
import { logged } from "./orgs";
import { newId } from "./secrets";
import { mustHaveChanged, save } from "./team/save";
import type { Member, Org } from "./types";

const MOST = 30;
export type Branch = { id: string; name: string; address: string; phone: string };
/** What a branch has done this year. The row without an id is everything that has no branch. */
export type BranchYear = { id: string | null; models: number; bookings: number; invoiced: number };

export const listBranches = async (orgId: string) =>
  (await env.DB.prepare("SELECT id, name, address, phone FROM branches WHERE org_id = ? ORDER BY name").bind(orgId).all<Branch>()).results;

/** For a filter: every branch, and the records that have none. */
export const branchChoices = (branches: Branch[]) => [...branches.map(({ id, name }) => ({ value: id, name })), { value: "none", name: "No branch" }];

/** The branch someone chose, or null for none. */
export async function needBranch(orgId: string, id: unknown): Promise<Branch | null> {
  if (id === null || id === undefined || id === "") return null;
  const row = typeof id === "string" ? await env.DB.prepare("SELECT id, name, address, phone FROM branches WHERE id = ? AND org_id = ?").bind(id, orgId).first<Branch>() : null;
  if (!row) throw new Refuse(404, "That branch doesn’t exist.");
  return row;
}
const read = (input: Input) => [text(input.name, "The name", 80), text(input.address, "The address", 300, false), text(input.phone, "The phone number", 40, false)] as const;
const sameName = (error: unknown): never => {
  if (/UNIQUE/i.test(String(error))) throw new Refuse(409, "There’s already a branch with that name.");
  throw error;
};

export async function addBranch(member: Member, input: Input) {
  const [name, address, phone] = read(input);
  const id = newId();
  const count = await env.DB.prepare("SELECT count(*) AS n FROM branches WHERE org_id = ?").bind(member.org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST) throw new Refuse(409, `A workspace can have up to ${MOST} branches.`);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO branches (id, org_id, name, address, phone, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, member.org.id, name, address, phone, Date.now()),
    logged(member, "added a branch", name, id),
  ]).catch(sameName);
  return id;
}

export async function changeBranch(member: Member, id: string, input: Input) {
  const values = read(input);
  await needBranch(member.org.id, id);
  await save([
    env.DB.prepare("UPDATE branches SET name = ?, address = ?, phone = ? WHERE id = ? AND org_id = ?").bind(...values, id, member.org.id),
    mustHaveChanged(),
    logged(member, "changed a branch", values[0], id),
  ]).catch(sameName);
}

/** Its models and bookings stay, without a branch. */
export async function deleteBranch(member: Member, id: string) {
  const branch = await needBranch(member.org.id, id);
  await save([
    env.DB.prepare("DELETE FROM branches WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    mustHaveChanged(),
    logged(member, "deleted a branch", branch!.name, id),
  ]);
}

/** Puts a model or a booking in a branch, or in none. */
export async function moveToBranch(member: Member, table: "models" | "jobs", id: string, branchId: unknown) {
  const [record, branch] = await Promise.all([getCore(table, member.org.id, id), needBranch(member.org.id, branchId)]);
  const name = "title" in record ? record.title : record.name;
  await env.DB.batch([
    env.DB.prepare(`UPDATE ${table} SET branch_id = ? WHERE id = ? AND org_id = ?`).bind(branch?.id ?? null, id, member.org.id),
    logged(member, branch ? `moved to the ${branch.name} branch` : "took out of its branch", name, id),
  ]);
}

/** This year for each branch: its active models, its confirmed and done bookings, and what was invoiced for those, before tax and less credits. */
export async function branchYears(org: Org): Promise<{ year: string; rows: BranchYear[] }> {
  const year = todayIn(org.timezone).slice(0, 4);
  const { results } = await env.DB.prepare(
    `SELECT id, sum(models) AS models, sum(bookings) AS bookings, sum(invoiced) AS invoiced FROM (
      SELECT branch_id AS id, 1 AS models, 0 AS bookings, 0 AS invoiced FROM models WHERE org_id = ?1 AND status = 'active'
      UNION ALL SELECT branch_id, 0, 1, 0 FROM jobs WHERE org_id = ?1 AND status IN ('confirmed', 'done') AND substr(starts_on, 1, 4) = ?2
      UNION ALL SELECT j.branch_id, 0, 0, CASE d.kind WHEN 'credit' THEN -d.net ELSE d.net END FROM money_documents d LEFT JOIN jobs j ON j.id = d.job_id AND j.org_id = d.org_id
        WHERE d.org_id = ?1 AND d.kind IN ('invoice', 'credit') AND d.state = 'issued' AND substr(d.issued_on, 1, 4) = ?2
    ) GROUP BY id`,
  ).bind(org.id, year).all<BranchYear>();
  return { year, rows: results };
}
