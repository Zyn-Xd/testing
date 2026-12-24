import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { type Input, items, oneOf, text } from "../input";
import { readUntil } from "../links";
import { logged } from "../orgs";
import { can } from "../permissions";
import { hashToken, newId, newToken } from "../secrets";
import { notify } from "../team/notify";
import { mustHaveChanged, save } from "../team/save";
import type { Member } from "../types";
import { type Scope, scopeKeys, scopes } from "./parts";

const MOST = 20;
export const KEY_START = "studio_";
export type KeyRow = { id: string; name: string; by: string; scopes: Scope[]; expires_on: string; used_at: number | null; created_at: number; ended: boolean };

export async function listKeys({ org }: Pick<Member, "org">): Promise<KeyRow[]> {
  const today = todayIn(org.timezone);
  const { results } = await env.DB.prepare("SELECT k.id, k.name, u.name AS by, k.scopes, k.expires_on, k.used_at, k.created_at FROM api_keys k JOIN users u ON u.id = k.user_id WHERE k.org_id = ? ORDER BY k.created_at DESC, k.id").bind(org.id).all<Omit<KeyRow, "scopes" | "ended"> & { scopes: string }>();
  return results.map((row) => ({ ...row, scopes: JSON.parse(row.scopes) as Scope[], ended: row.expires_on < today }));
}

/** Makes a key and answers with it, this once. The other managers are told, because it opens the workspace to a program. */
export async function makeKey(member: Member, input: Input) {
  const { org, user } = member;
  const name = text(input.name, "What it’s for", 60);
  const asked = new Set(items(input.scopes, "parts", scopeKeys.length).map((scope) => oneOf(scope, scopeKeys, "What it can read")));
  const chosen = scopeKeys.filter((scope) => asked.has(scope));
  if (!chosen.length) throw new Refuse(400, "Choose what it can read.");
  if (chosen.includes("money") && !can(member.role, "money")) throw new Refuse(403, "Your role doesn’t include money, so a key of yours can’t either.");
  const until = readUntil(org, input.until);
  const key = KEY_START + newToken();
  await save([
    env.DB.prepare(`INSERT INTO api_keys (id, org_id, user_id, name, hash, scopes, expires_on, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT count(*) FROM api_keys WHERE org_id = ?2) < ${MOST}`).bind(newId(), org.id, user.id, name, await hashToken(key), JSON.stringify(chosen), until, Date.now()),
    mustHaveChanged(),
    logged(member, "made a key for another program", `${name}: ${chosen.map((scope) => scopes[scope].name.toLowerCase()).join(", ")}`),
    notify(org.id, { to: "manage", except: user.id, text: `${user.name} made a key that lets another program read this workspace.`, path: "team/connections" }),
  ], `A workspace can have up to ${MOST} keys. Cancel one first.`);
  return key;
}
/** Anyone who manages the workspace can stop any key. */
export async function cancelKey(member: Member, id: string) {
  const key = await env.DB.prepare("SELECT name FROM api_keys WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ name: string }>();
  if (!key) throw new Refuse(404, "That key is already gone.");
  await save([env.DB.prepare("DELETE FROM api_keys WHERE id = ? AND org_id = ?").bind(id, member.org.id), mustHaveChanged(), logged(member, "cancelled a key", key.name)], "That key is already gone.");
}
