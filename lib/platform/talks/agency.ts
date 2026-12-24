import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { type Input, items } from "../input";
import { tellModel, untell } from "../me/news";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { addLine, FULL, readBody, readSubject, type Side } from "./lines";

/* The agency's side of its conversations. Everyone who changes records shares one inbox, less the ones about money. */

export const TALKS_A_PAGE = 30;
const MOST_AT_ONCE = 100;
export const talkViews = ["waiting", "open", "closed"] as const;
export type TalkView = (typeof talkViews)[number];
export type TalkRow = { id: string; subject: string; money: 0 | 1; last_side: Side; last_at: number; closed_at: number | null; model_id: string | null; client_id: string | null; name: string; said: string; unread: 0 | 1 };

const sees = (member: Member) => (can(member.role, "money") ? 1 : 0);
const FROM = "FROM talks t LEFT JOIN models m ON m.id = t.model_id LEFT JOIN clients c ON c.id = t.client_id LEFT JOIN talk_seen s ON s.talk_id = t.id AND s.user_id = ?2 WHERE t.org_id = ?1 AND t.money <= ?3";
const UNREAD = "t.last_side = 'them' AND t.last_at > coalesce(s.seen_at, 0)";

export async function listTalks(member: Member, view: TalkView, search: string, page: number) {
  const where = { waiting: "t.closed_at IS NULL AND t.last_side = 'them'", open: "t.closed_at IS NULL", closed: "t.closed_at IS NOT NULL" };
  const mine = [member.org.id, member.user.id, sees(member)];
  const [rows, counts] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(
      `SELECT t.id, t.subject, t.money, t.last_side, t.last_at, t.closed_at, t.model_id, t.client_id, coalesce(m.name, c.name) AS name, ${UNREAD} AS unread,
         (SELECT substr(l.body, 1, 160) FROM talk_lines l WHERE l.talk_id = t.id ORDER BY l.created_at DESC, l.rowid DESC LIMIT 1) AS said
       ${FROM} AND ${where[view]} AND (?4 = '' OR instr(lower(t.subject || ' ' || coalesce(m.name, c.name)), lower(?4)) > 0) ORDER BY ${view === "waiting" ? "t.last_at" : "t.last_at DESC"}, t.id LIMIT ?5 OFFSET ?6`,
    ).bind(...mine, search, TALKS_A_PAGE + 1, (page - 1) * TALKS_A_PAGE),
    env.DB.prepare(`SELECT coalesce(sum(${where.waiting}), 0) AS waiting, coalesce(sum(${where.open}), 0) AS open, coalesce(sum(${where.closed}), 0) AS closed ${FROM}`).bind(...mine),
  ]);
  return { rows: rows.results.slice(0, TALKS_A_PAGE) as TalkRow[], more: rows.results.length > TALKS_A_PAGE, counts: counts.results[0] as Record<TalkView, number> };
}

/** How many conversations have something this person hasn't read, for the menu. */
export const unreadTalks = async (member: Member) =>
  can(member.role, "write") ? ((await env.DB.prepare(`SELECT count(*) AS n ${FROM} AND t.closed_at IS NULL AND ${UNREAD}`).bind(member.org.id, member.user.id, sees(member)).first<{ n: number }>())?.n ?? 0) : 0;

export type AgencyTalk = Omit<TalkRow, "said"> & { job_id: string | null; job: string | null; readers: string | null };
export async function getTalk(member: Member, id: string) {
  // Who has read it matters: a message nobody opened may need a phone call.
  const talk = await env.DB.prepare(
    `SELECT t.id, t.subject, t.money, t.last_side, t.last_at, t.closed_at, t.model_id, t.client_id, coalesce(m.name, c.name) AS name, ${UNREAD} AS unread, t.job_id,
       (SELECT j.title FROM jobs j WHERE j.id = t.job_id) AS job,
       (SELECT group_concat(u.name, ', ') FROM talk_seen r JOIN users u ON u.id = r.user_id WHERE r.talk_id = t.id AND r.seen_at >= t.last_at AND t.last_side = 'agency'
         AND (EXISTS (SELECT 1 FROM model_accounts a WHERE a.model_id = t.model_id AND a.user_id = r.user_id) OR EXISTS (SELECT 1 FROM client_accounts a WHERE a.client_id = t.client_id AND a.user_id = r.user_id))) AS readers
     ${FROM} AND t.id = ?4`,
  ).bind(member.org.id, member.user.id, sees(member), id).first<AgencyTalk>();
  if (!talk) throw new Refuse(404, "That conversation doesn’t exist.");
  return talk;
}

export type Reachable = { id: string; name: string };
/** The models and clients who can read a message here, because someone has an account for them. */
export async function reachable(orgId: string, jobId = "") {
  const [models, clients] = await env.DB.batch<Reachable>([
    env.DB.prepare("SELECT m.id, m.name FROM models m WHERE m.org_id = ?1 AND m.status <> 'archived' AND EXISTS (SELECT 1 FROM model_accounts a WHERE a.model_id = m.id) AND (?2 = '' OR EXISTS (SELECT 1 FROM job_models j WHERE j.job_id = ?2 AND j.model_id = m.id)) ORDER BY m.name, m.id LIMIT 2000").bind(orgId, jobId),
    env.DB.prepare("SELECT c.id, c.name FROM clients c WHERE c.org_id = ?1 AND c.status <> 'archived' AND EXISTS (SELECT 1 FROM client_accounts a WHERE a.client_id = c.id) AND (?2 = '' OR c.id = (SELECT client_id FROM jobs WHERE id = ?2 AND org_id = ?1)) ORDER BY c.name, c.id LIMIT 2000").bind(orgId, jobId),
  ]);
  return { models: models.results, clients: clients.results };
}

/** Starts a conversation with each person picked. They never see who else got the same message, and answers come back apart. */
export async function startTalks(member: Member, input: Input) {
  const { org, user } = member;
  const [subject, body] = [readSubject(input.subject), readBody(input.body)];
  const money = input.money === "on" || input.money === true ? 1 : 0;
  if (money && !sees(member)) throw new Refuse(403, "Your role doesn’t allow messages about money.");
  const chosen = [...new Set([...items(input.models ?? [], "models", MOST_AT_ONCE).map((id) => `model:${id}`), ...items(input.clients ?? [], "clients", MOST_AT_ONCE).map((id) => `client:${id}`)])];
  if (!chosen.length) throw new Refuse(400, "Choose who it’s for.");
  if (chosen.length > MOST_AT_ONCE) throw new Refuse(400, `Send it to up to ${MOST_AT_ONCE} at a time.`);
  const job = input.job_id ? (await getCore("jobs", org.id, input.job_id)).id : null;
  const can = await reachable(org.id);
  const known = new Set([...can.models.map(({ id }) => `model:${id}`), ...can.clients.map(({ id }) => `client:${id}`)]);
  if (chosen.some((one) => !known.has(one))) throw new Refuse(409, "Someone you chose has no account any more, so they couldn’t read it. Reload the page and choose again.");
  const now = Date.now();
  const made = chosen.map((one) => ({ id: newId(), kind: one.slice(0, one.indexOf(":")), to: one.slice(one.indexOf(":") + 1) }));
  await env.DB.batch(made.flatMap(({ id, kind, to }) => [
    env.DB.prepare("INSERT INTO talks (id, org_id, model_id, client_id, job_id, subject, money, last_side, last_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'agency', ?8, ?8)").bind(id, org.id, kind === "model" ? to : null, kind === "client" ? to : null, job, subject, money, now),
    addLine(org.id, id, "agency", user, body, now),
    ...(kind === "model" ? [tellModel(org.id, to, `New message: ${subject}`, `messages/${id}`, id)] : []),
  ]));
  await logged(member, made.length === 1 ? "sent a message" : `sent a message to ${made.length} people`, subject).run();
  return made.map(({ id }) => id);
}

export async function answerTalk(member: Member, id: string, input: Input) {
  const talk = await getTalk(member, id);
  const body = readBody(input.body);
  const [made] = await env.DB.batch([
    addLine(member.org.id, id, "agency", member.user, body),
    untell(member.org.id, id),
    ...(talk.model_id ? [tellModel(member.org.id, talk.model_id, `New message: ${talk.subject}`, `messages/${id}`, id)] : []),
  ]);
  if (!made.results.length) throw new Refuse(409, FULL);
}

/** Puts a conversation away, or brings it back. They can still read it and write in it, which opens it again. */
export async function closeTalk(member: Member, id: string, input: Input) {
  await getTalk(member, id);
  await env.DB.prepare("UPDATE talks SET closed_at = ? WHERE id = ? AND org_id = ?").bind(input.closed === true ? Date.now() : null, id, member.org.id).run();
}
