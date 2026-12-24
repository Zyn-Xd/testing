import { env } from "../../server/env";
import type { Input } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";
import { untellPay } from "./news";

/* What an agency shows in its models' accounts, and who has one. */

export type Access = { pay: boolean };
export async function getAccess(orgId: string): Promise<Access> {
  const row = await env.DB.prepare("SELECT show_pay FROM model_access WHERE org_id = ?").bind(orgId).first<{ show_pay: number }>();
  return { pay: row?.show_pay === 1 };
}
export async function saveAccess(member: Member, input: Input) {
  const pay = input.pay === "on" || input.pay === true;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO model_access (org_id, show_pay, updated_at) VALUES (?, ?, ?) ON CONFLICT (org_id) DO UPDATE SET show_pay = excluded.show_pay, updated_at = excluded.updated_at").bind(member.org.id, pay ? 1 : 0, Date.now()),
    ...(pay ? [] : [untellPay(member.org.id)]),
    logged(member, pay ? "let models see their pay in their accounts" : "stopped showing models their pay in their accounts", ""),
  ]);
}

export const accountStates = ["all", "none", "invited", "open"] as const;
export type AccountState = (typeof accountStates)[number];
export const ACCOUNTS_A_PAGE = 50;
export type AccountRow = { id: string; name: string; accounts: number; invites: number; seen_at: number | null };
/** Every model who hasn't left, with whether anyone can sign in as them. */
export async function accountRows(orgId: string, state: AccountState, page: number) {
  const rows = `SELECT m.id, m.name, (SELECT count(*) FROM model_accounts a WHERE a.model_id = m.id) AS accounts, (SELECT count(*) FROM model_invites i WHERE i.model_id = m.id AND i.expires_at > ?2) AS invites, (SELECT max(seen_at) FROM model_accounts a WHERE a.model_id = m.id) AS seen_at FROM models m WHERE m.org_id = ?1 AND m.status <> 'archived'`;
  const wanted = { all: "1", none: "accounts = 0 AND invites = 0", invited: "accounts = 0 AND invites > 0", open: "accounts > 0" }[state];
  const [list, sums] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(`SELECT * FROM (${rows}) WHERE ${wanted} ORDER BY name, id LIMIT ?3 OFFSET ?4`).bind(orgId, Date.now(), ACCOUNTS_A_PAGE, (page - 1) * ACCOUNTS_A_PAGE),
    env.DB.prepare(`SELECT count(*) AS "all", coalesce(sum(accounts = 0 AND invites = 0), 0) AS none, coalesce(sum(accounts = 0 AND invites > 0), 0) AS invited, coalesce(sum(accounts > 0), 0) AS open FROM (${rows})`).bind(orgId, Date.now()),
  ]);
  return { rows: list.results as AccountRow[], counts: sums.results[0] as Record<AccountState, number> };
}
