import { limit } from "../../server/auth";
import { env } from "../../server/env";
import { Refuse, reply } from "../../server/http";
import { todayIn } from "../bookings/days";
import { adultIfBornBy } from "../models/rules";
import { can } from "../permissions";
import { hashToken } from "../secrets";
import type { Role } from "../types";
import { cursorOf, fieldsFor, isPart, PAGE, type Part, parts, partKeys, type ProblemCode, problems, RATE, readCursor, readMoment, type Scope, scopeKeys, shape } from "./parts";

class Problem extends Error {
  readonly code: ProblemCode;
  readonly headers: Record<string, string>;
  constructor(code: ProblemCode, message: string, headers: Record<string, string> = {}) {
    super(message);
    this.code = code;
    this.headers = headers;
  }
}
const failed = (code: ProblemCode, message: string, headers: Record<string, string> = {}) => reply({ error: { code, message } }, problems[code].status, headers);

/** Wraps an address of the API, so every failure has the same form. Cookies are never looked at: only a key opens it. */
export const answer = <Args extends unknown[]>(handler: (visit: Visit, request: Request, ...args: Args) => Promise<unknown>) => async (request: Request, ...args: Args) => {
  try {
    return reply(await handler(await openWith(request), request, ...args));
  } catch (error) {
    if (error instanceof Problem) return failed(error.code, error.message, error.headers);
    if (error instanceof Refuse && error.status === 429) return failed("too_many", error.message, { "retry-after": "900" });
    console.error(error);
    return failed("broken", problems.broken.note);
  }
};
export const readOnly = async () => failed("read_only", problems.read_only.note, { allow: "GET" });

export type Visit = { org: { id: string; name: string; timezone: string }; scopes: Scope[]; key: string; until: string };

/** Who is asking. The key's maker must still be here and still be allowed all of it, whatever the key says. */
async function openWith(request: Request): Promise<Visit> {
  const wrong = () => new Problem("no_key", "Send a key that works, as: Authorization: Bearer studio_…", { "www-authenticate": "Bearer" });
  const key = (request.headers.get("authorization") ?? "").match(/^Bearer +(studio_[0-9a-f]{64})$/i)?.[1];
  if (!key) throw wrong();
  const now = Date.now();
  // Counting and reading in one statement, so requests at the same moment are all counted.
  const row = await env.DB.prepare(
    `UPDATE api_keys SET window_uses = CASE WHEN window_at > ?2 - ${RATE.window} THEN window_uses + 1 ELSE 1 END, window_at = CASE WHEN window_at > ?2 - ${RATE.window} THEN window_at ELSE ?2 END, used_at = ?2
     WHERE hash = ?1 RETURNING org_id, user_id, name, scopes, expires_on, window_at, window_uses`,
  ).bind(await hashToken(key), now).first<{ org_id: string; user_id: string; name: string; scopes: string; expires_on: string; window_at: number; window_uses: number }>();
  const org = row && (await env.DB.prepare("SELECT o.id, o.name, o.timezone, m.role FROM orgs o JOIN members m ON m.org_id = o.id AND m.user_id = ? WHERE o.id = ?").bind(row.user_id, row.org_id).first<Visit["org"] & { role: Role }>());
  if (!row || !org || !can(org.role, "manage") || row.expires_on < todayIn(org.timezone)) {
    await limit(request, "api key", { mine: 60, everyone: 5000, window: 900_000 });
    throw wrong();
  }
  if (row.window_uses > RATE.uses) throw new Problem("too_many", `This key can be used ${RATE.uses} times a minute. Wait a little.`, { "retry-after": String(Math.max(1, Math.ceil((row.window_at + RATE.window - now) / 1000))) });
  const given = JSON.parse(row.scopes) as string[];
  return { org: { id: org.id, name: org.name, timezone: org.timezone }, key: row.name, until: row.expires_on, scopes: scopeKeys.filter((scope) => given.includes(scope) && (scope !== "money" || can(org.role, "money"))) };
}

export const about = async ({ org, key, scopes, until }: Visit) => ({ workspace: org.name, key, scopes, works_until: until, parts: partKeys.filter((name) => scopes.includes(parts[name].scope)) });

function open(visit: Visit, name: string): Part {
  if (!isPart(name)) throw new Problem("not_found", `There is no “${name.slice(0, 40)}”. There are ${partKeys.join(", ")}.`);
  const part: Part = parts[name];
  if (!visit.scopes.includes(part.scope)) throw new Problem("not_allowed", `This key can’t read ${part.name.toLowerCase()}.`);
  return part;
}
/** Everything a question can use, in the order the SQL numbers it. */
const select = (part: Part, scopes: Scope[]) => `WITH given AS (SELECT ?1, ?2, ?3, ?4, ?5) SELECT t.updated_at AS _at, t.id AS _id, ${fieldsFor(part, scopes).map(([name, { sql }]) => `${sql} AS ${name}`).join(", ")} FROM ${part.from} WHERE t.org_id = ?1 AND (${part.where})`;

/** One page, oldest change first. A record that changes while someone is reading moves to the end, so it's seen again and never missed. */
export async function readList(visit: Visit, name: string, params: URLSearchParams) {
  const part = open(visit, name);
  const odd = [...params.keys()].find((key) => !["limit", "cursor", "updated_since"].includes(key));
  if (odd !== undefined) throw new Problem("bad_request", `“${odd.slice(0, 40)}” isn’t something you can ask for. There are limit, cursor and updated_since.`);
  const size = params.get("limit") ?? String(PAGE.usual);
  if (!/^\d{1,3}$/.test(size) || Number(size) < 1 || Number(size) > PAGE.most) throw new Problem("bad_request", `limit should be from 1 to ${PAGE.most}.`);
  const since = params.has("updated_since") ? readMoment(params.get("updated_since")!) : 0;
  if (since === null) throw new Problem("bad_request", "updated_since should look like 2026-05-14 or 2026-05-14T09:30:00Z.");
  const after = params.has("cursor") ? readCursor(params.get("cursor")!) : { at: -1, id: "" };
  if (!after) throw new Problem("bad_request", "That cursor can’t be read. Use next_cursor from the page before, as it is.");
  const most = Number(size);
  const { results } = await env.DB.prepare(`${select(part, visit.scopes)} AND t.updated_at >= ?2 AND (t.updated_at, t.id) > (?3, ?4) ORDER BY t.updated_at, t.id LIMIT ${most + 1}`)
    .bind(visit.org.id, since, after.at, after.id, adultIfBornBy(todayIn(visit.org.timezone))).all<Record<string, unknown> & { _at: number; _id: string }>();
  const page = results.slice(0, most);
  const last = page.at(-1);
  return { data: page.map((row) => shape(part, visit.scopes, row)), next_cursor: results.length > most && last ? cursorOf(last._at, last._id) : null };
}
export async function readOne(visit: Visit, name: string, id: string) {
  const part = open(visit, name);
  const row = await env.DB.prepare(`${select(part, visit.scopes)} AND t.id = ?4`).bind(visit.org.id, 0, 0, id, adultIfBornBy(todayIn(visit.org.timezone))).first<Record<string, unknown>>();
  if (!row) throw new Problem("not_found", `There is no such ${part.one}.`);
  return { data: shape(part, visit.scopes, row) };
}
