import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, items } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";
import { pairKey } from "./match";
import type { Client } from "./types";

const MOST = 50;

/** The pairs this workspace has said are different clients, ready for findGroups. */
export const clientsApart = async (orgId: string) =>
  new Set((await env.DB.prepare("SELECT one_id, two_id FROM client_apart WHERE org_id = ?").bind(orgId).all<{ one_id: string; two_id: string }>()).results.map((row) => pairKey(row.one_id, row.two_id)));

/** Says a client is a different one from each of the others, so they stop being shown as duplicates. */
export async function setApart(member: Member, client: Client, input: Input) {
  const others = [...new Set(items(input.from, "clients", MOST))];
  if (!others.length || others.includes(client.id)) throw new Refuse(400, "Pick two different clients.");
  const pairs = JSON.stringify(others);
  const found = await env.DB.prepare("SELECT count(*) AS n FROM clients WHERE org_id = ? AND id IN (SELECT value FROM json_each(?))").bind(member.org.id, pairs).first<{ n: number }>();
  if (found?.n !== others.length) throw new Refuse(404, "That client doesn’t exist.");
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO client_apart (org_id, one_id, two_id) SELECT ?1, min(?2, value), max(?2, value) FROM json_each(?3)").bind(member.org.id, client.id, pairs),
    logged(member, "said a client isn’t a duplicate", client.name, client.id),
  ]);
}

export async function forgetApart(member: Member) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM client_apart WHERE org_id = ?").bind(member.org.id),
    logged(member, "showed every possible duplicate again", ""),
  ]);
}
