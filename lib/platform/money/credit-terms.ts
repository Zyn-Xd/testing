import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { type Input, text } from "../input";
import { readMoney } from "../money";
import { logged } from "../orgs";
import { can } from "../permissions";
import type { Member, Org } from "../types";
import { type Credit, creditWarnings } from "./credit-words";

/* How much a client may owe at once, and clients to stop working for. It only warns: the person who knows the client decides. */


// Issued invoices keep pointing at a client that was merged, so those count for the one that stayed. Only the workspace's own currency can be compared with a limit.
const terms = `SELECT k.client_id, c.name, k.credit_limit, k.on_stop, k.reason,
  coalesce((SELECT sum(i.balance) FROM money_invoices i WHERE i.org_id = k.org_id AND i.state = 'issued' AND i.balance > 0 AND i.currency = ?2 AND (i.client_id = k.client_id OR i.client_id IN (SELECT from_id FROM client_merges WHERE into_id = k.client_id AND org_id = k.org_id))), 0) AS owed
  FROM client_credit k JOIN clients c ON c.id = k.client_id WHERE k.org_id = ?1`;

/** Everyone with terms, those to look at first. */
export const listCredit = async (org: Pick<Org, "id" | "currency">) =>
  (await env.DB.prepare(`SELECT * FROM (${terms}) ORDER BY on_stop DESC, (credit_limit IS NOT NULL AND owed > credit_limit) DESC, name, client_id LIMIT 500`).bind(org.id, org.currency).all<Credit>()).results;
export const getCredit = (org: Pick<Org, "id" | "currency">, clientId: string) => env.DB.prepare(`${terms} AND k.client_id = ?3`).bind(org.id, org.currency, clientId).first<Credit>();

export async function saveCredit(member: Member, clientId: string, input: Input) {
  const client = await getCore("clients", member.org.id, clientId);
  const typed = text(input.limit, "The limit", 20, false);
  const limit = typed ? readMoney(typed) : null;
  if (typed && limit === null) throw new Refuse(400, "The limit can’t be read. Use figures like 5000 or 5000.00.");
  const stop = input.on_stop === "on" || input.on_stop === true;
  const reason = text(input.reason, "The reason", 300, false);
  if (stop && !reason) throw new Refuse(400, "Say why they’re on stop, so your team knows.");
  const before = await getCredit(member.org, client.id);
  await env.DB.batch([
    limit === null && !stop
      ? env.DB.prepare("DELETE FROM client_credit WHERE client_id = ? AND org_id = ?").bind(client.id, member.org.id)
      : env.DB.prepare("INSERT INTO client_credit (client_id, org_id, credit_limit, on_stop, reason, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (client_id) DO UPDATE SET credit_limit = excluded.credit_limit, on_stop = excluded.on_stop, reason = excluded.reason, updated_at = excluded.updated_at")
          .bind(client.id, member.org.id, limit, stop ? 1 : 0, stop ? reason : "", Date.now()),
    logged(member, stop && !before?.on_stop ? "put on stop" : !stop && before?.on_stop ? "took off stop" : "changed the credit terms of", client.name, client.id),
  ]);
}

/** For confirming a booking. People who don't see money are told a client is on stop, but not why, or what anyone owes. */
export async function bookingWarnings(member: Member, clientId: string | null) {
  const credit = clientId ? await getCredit(member.org, clientId) : null;
  if (can(member.role, "money")) return creditWarnings(credit, member.org.currency);
  return credit?.on_stop ? [`${credit.name} is on stop. Ask someone who looks after money before you confirm.`] : [];
}
