import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import type { AskKind, AskState } from "../client-area/ask-words";
import { type Input, text } from "../input";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import { mustHaveChanged, save } from "../team/save";
import type { Member } from "../types";

/*
 * The agency's side of what clients ask from their accounts. A question about held dates needs no button to agree to it:
 * confirming or cancelling the booking settles it, through a rule in the database (migrations/0139_client_asks.sql).
 */

export type Ask = { id: string; client_id: string; client: string; asked_by: string; kind: AskKind; job_id: string | null; title: string; starts_on: string | null; ends_on: string | null; place: string; details: string; budget: string; state: AskState; reply: string; created_at: number; answered_at: number | null; package_id: string | null; set_name: string | null; likes: string | null };

/** The models this person said yes to, in the set they asked from. Theirs are the answers kept under their own account. */
const liked = (ask: string) => `package_links l ON l.package_id = ${ask}.package_id AND l.hash = 'account:' || ${ask}.package_id || ':' || ${ask}.user_id JOIN package_answers a ON a.link_id = l.id AND a.answer = 'yes' JOIN models m ON m.id = a.model_id AND m.org_id = ${ask}.org_id AND m.status = 'active'`;
const read = `SELECT x.id, x.client_id, c.name AS client, x.asked_by, x.kind, x.job_id, x.title, x.starts_on, x.ends_on, x.place, x.details, CASE WHEN ?2 = 1 THEN x.budget ELSE '' END AS budget, x.state, x.reply, x.created_at, x.answered_at, x.package_id, p.title AS set_name,
  (SELECT group_concat(name, ', ') FROM (SELECT m.name FROM client_asks y JOIN ${liked("y")} WHERE y.id = x.id ORDER BY m.name)) AS likes
  FROM client_asks x JOIN clients c ON c.id = x.client_id LEFT JOIN packages p ON p.id = x.package_id WHERE x.org_id = ?1`;

/** What waits, oldest first, and the latest that was settled. */
export async function listAsks({ org, role }: Member, clientId = "") {
  const money = can(role, "money") ? 1 : 0;
  const [waiting, settled] = await env.DB.batch<Ask>([
    env.DB.prepare(`${read} AND (?3 = '' OR x.client_id = ?3) AND x.state = 'waiting' ORDER BY x.created_at, x.id LIMIT 200`).bind(org.id, money, clientId),
    env.DB.prepare(`${read} AND (?3 = '' OR x.client_id = ?3) AND x.state <> 'waiting' ORDER BY x.answered_at DESC, x.id LIMIT 30`).bind(org.id, money, clientId),
  ]);
  return { waiting: waiting.results, settled: settled.results };
}

/** The question waiting about one booking, for the top of its page. */
export const askOn = ({ org }: Member, jobId: string) =>
  env.DB.prepare("SELECT x.id, x.kind, x.asked_by, x.details, c.name AS client FROM client_asks x JOIN clients c ON c.id = x.client_id WHERE x.org_id = ? AND x.job_id = ? AND x.kind <> 'booking' AND x.state = 'waiting'").bind(org.id, jobId).first<Pick<Ask, "id" | "kind" | "asked_by" | "details" | "client">>();

const DEALT = "Someone else has already dealt with this, or the client took it back. Reload the page to see where it stands.";
async function find(orgId: string, id: string) {
  const found = await env.DB.prepare("SELECT x.id, x.kind, x.title, x.client_id, c.name AS client FROM client_asks x JOIN clients c ON c.id = x.client_id WHERE x.id = ? AND x.org_id = ?").bind(id, orgId).first<Pick<Ask, "id" | "kind" | "title" | "client_id" | "client">>();
  if (!found) throw new Refuse(404, "That isn’t here any more. The client may have taken it back.");
  return found;
}

/** Makes an enquiry from a request, with the models they liked on it. All together and only once. */
export async function agreeToAsk(member: Member, id: string) {
  const { org, user } = member;
  const found = await find(org.id, id);
  if (found.kind !== "booking") throw new Refuse(409, "Confirm or cancel the booking itself. That answers the client too.");
  const job = newId();
  const now = Date.now();
  await save([
    env.DB.prepare("INSERT INTO jobs (id, org_id, client_id, title, status, starts_on, ends_on, created_at, updated_at) SELECT ?1, org_id, client_id, title, 'enquiry', starts_on, coalesce(ends_on, starts_on), ?4, ?4 FROM client_asks WHERE id = ?2 AND org_id = ?3 AND state = 'waiting'").bind(job, id, org.id, now),
    mustHaveChanged(),
    // The budget stays on the request, because these notes can be read by people who don't see fees.
    env.DB.prepare("INSERT INTO booking_details (job_id, org_id, location, notes) SELECT ?1, org_id, place, trim('Asked for by ' || asked_by || char(10) || details, char(10)) FROM client_asks WHERE id = ?2 AND org_id = ?3").bind(job, id, org.id),
    env.DB.prepare(`INSERT INTO job_models (job_id, model_id, org_id) SELECT ?1, m.id, x.org_id FROM client_asks x JOIN ${liked("x")} WHERE x.id = ?2 AND x.org_id = ?3`).bind(job, id, org.id),
    env.DB.prepare("INSERT INTO booking_history (id, org_id, job_id, user_id, action, detail, created_at) VALUES (?, ?, ?, ?, 'Added the booking', 'Asked for from the client’s account', ?)").bind(newId(), org.id, job, user.id, now),
    env.DB.prepare("UPDATE client_asks SET state = 'agreed', job_id = ?, answered_at = ? WHERE id = ? AND org_id = ? AND state = 'waiting'").bind(job, now, id, org.id),
    mustHaveChanged(),
    logged(member, "made an enquiry from a client’s request", found.title, job),
  ], DEALT);
  return job;
}

export async function refuseAsk(member: Member, id: string, input: Input) {
  const found = await find(member.org.id, id);
  await save([
    env.DB.prepare("UPDATE client_asks SET state = 'refused', reply = ?, answered_at = ? WHERE id = ? AND org_id = ? AND state = 'waiting'").bind(text(input.reply, "What to tell them", 500), Date.now(), id, member.org.id),
    mustHaveChanged(),
    logged(member, "turned down a request from", found.client, found.client_id),
  ], DEALT);
}
