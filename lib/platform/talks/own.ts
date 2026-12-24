import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import type { ClientVisit } from "../client-area/visit";
import type { Input } from "../input";
import type { AccountVisit } from "../me/visit";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { User } from "../types";
import { addLine, FULL, readBody, readSubject, type Side } from "./lines";

/* Conversations in the account of a model or of someone at a client. Everyone with an account for the same model or client shares them. */

/** Who is talking. `base` is where their pages are, and `api` the same place under /api/studio. */
export type Party = { orgId: string; org: string; timezone: string; kind: "model" | "client"; recordId: string; name: string; user: User; money: 0 | 1; base: string; api: string };
export const partyOf = (visit: AccountVisit | ClientVisit): Party => {
  const shared = { orgId: visit.org_id, org: visit.org, timezone: visit.timezone, name: visit.name, user: visit.user };
  return "model_id" in visit
    ? { ...shared, kind: "model", recordId: visit.model_id, money: 1, base: `/me/${visit.model_id}`, api: `me/${visit.model_id}` }
    : { ...shared, kind: "client", recordId: visit.client_id, money: visit.money, base: `/client/${visit.client_id}`, api: `as/${visit.client_id}` };
};

const MOST_OPEN = 50;
export type OwnTalk = { id: string; subject: string; money: 0 | 1; last_side: Side; last_at: number; said: string; unread: 0 | 1 };
// People at a client who don't see invoices don't see conversations about money either.
const mine = ({ kind }: Party) => `FROM talks t LEFT JOIN talk_seen s ON s.talk_id = t.id AND s.user_id = ?3 WHERE t.org_id = ?1 AND t.${kind}_id = ?2 AND t.money <= ?4`;
const facts = ({ orgId, recordId, user, money }: Party) => [orgId, recordId, user.id, money] as const;
const UNREAD = "t.last_side = 'agency' AND t.last_at > coalesce(s.seen_at, 0)";
const columns = `t.id, t.subject, t.money, t.last_side, t.last_at, ${UNREAD} AS unread, (SELECT substr(l.body, 1, 160) FROM talk_lines l WHERE l.talk_id = t.id ORDER BY l.created_at DESC, l.rowid DESC LIMIT 1) AS said`;

export const ownTalks = async (party: Party) => (await env.DB.prepare(`SELECT ${columns} ${mine(party)} ORDER BY t.last_at DESC, t.id LIMIT 100`).bind(...facts(party)).all<OwnTalk>()).results;
export const unreadOwn = async (party: Party) => (await env.DB.prepare(`SELECT count(*) AS n ${mine(party)} AND ${UNREAD}`).bind(...facts(party)).first<{ n: number }>())?.n ?? 0;
export async function ownTalk(party: Party, id: string) {
  const talk = await env.DB.prepare(`SELECT ${columns} ${mine(party)} AND t.id = ?5`).bind(...facts(party), id).first<OwnTalk>();
  if (!talk) throw new Refuse(404, "That conversation isn’t here any more.");
  return talk;
}

/** Tells the team once. A second message before anyone looked replaces the first notice, so nobody gets a pile of them. */
function tellTeam({ orgId, name }: Party, id: string, subject: string, money: 0 | 1): Statement[] {
  const path = `inbox/${id}`;
  return [
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ? AND path = ? AND read_at IS NULL").bind(orgId, path),
    notify(orgId, { to: money ? "money" : "write", text: `${name} wrote to you: ${subject}`, path, kind: "talks" }),
  ];
}

export async function startOwnTalk(party: Party, input: Input) {
  const [subject, body] = [readSubject(input.subject), readBody(input.body)];
  const money = (input.money === "on" || input.money === true) && party.money ? 1 : 0;
  const id = newId();
  const now = Date.now();
  const column = `${party.kind}_id`;
  const [made] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO talks (id, org_id, ${column}, subject, money, last_side, last_at, created_at) SELECT ?1, ?2, ?3, ?4, ?5, 'them', ?6, ?6 WHERE (SELECT count(*) FROM talks WHERE ${column} = ?3 AND closed_at IS NULL AND last_side = 'them') < ${MOST_OPEN} RETURNING id`).bind(id, party.orgId, party.recordId, subject, money, now),
    env.DB.prepare("INSERT INTO talk_lines (id, org_id, talk_id, side, user_id, who, body, created_at) SELECT ?1, org_id, id, 'them', ?3, ?4, ?5, ?6 FROM talks WHERE id = ?2").bind(newId(), id, party.user.id, party.user.name, body, now),
  ]);
  if (!made.results.length) throw new Refuse(409, `${party.org} has ${MOST_OPEN} of your messages to answer already. Add to one of those instead.`);
  await env.DB.batch(tellTeam(party, id, subject, money));
  return id;
}

export async function answerOwnTalk(party: Party, id: string, input: Input) {
  const talk = await ownTalk(party, id);
  const body = readBody(input.body);
  const [made] = await env.DB.batch([addLine(party.orgId, id, "them", party.user, body), ...tellTeam(party, id, talk.subject, talk.money)]);
  if (!made.results.length) throw new Refuse(409, FULL);
}
