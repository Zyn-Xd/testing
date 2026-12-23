import { env } from "../../server/env";
import { writeCsv } from "../clients/csv";
import type { Org } from "../types";
import { isDay } from "../../format";
import { dayEnd, dayStart } from "./time";

export const LINES_A_PAGE = 50;
export type HistoryFilter = { person: string; action: string; words: string; from: string; to: string; page: number };
export type HistoryLine = { id: string; name: string | null; action: string; subject: string; created_at: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined, max = 100) => (typeof value === "string" ? value.trim().slice(0, max) : "");
/** A page number from the address. Anything odd is page 1. */
export const pageNumber = (value: string | string[] | undefined) => (/^[1-9]\d{0,4}$/.test(one(value)) ? Number(value) : 1);

/** Filters come from the address, so a filtered page can be bookmarked. Anything odd is ignored. */
export function readFilter(params: Params): HistoryFilter {
  const day = (value: string) => (isDay(value) ? value : "");
  return { person: one(params.person), action: one(params.action, 200), words: one(params.words), from: day(one(params.from)), to: day(one(params.to)), page: pageNumber(params.page) };
}

const WHERE = `a.org_id = ?1 AND (?2 = '' OR a.user_id = ?2) AND (?3 = '' OR a.action = ?3) AND (?4 = '' OR instr(lower(a.subject), lower(?4)) > 0) AND a.created_at >= ?5 AND a.created_at < ?6`;

const valuesOf = (org: Org, filter: HistoryFilter) => [org.id, filter.person, filter.action, filter.words, filter.from ? dayStart(filter.from, org.timezone) : 0, filter.to ? dayEnd(filter.to, org.timezone) : Number.MAX_SAFE_INTEGER];

export async function readHistory(org: Org, filter: HistoryFilter) {
  const values = valuesOf(org, filter);
  const [lines, count] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(`SELECT a.id, u.name, a.action, a.subject, a.created_at FROM activity a LEFT JOIN users u ON u.id = a.user_id WHERE ${WHERE} ORDER BY a.created_at DESC, a.id LIMIT ?7 OFFSET ?8`).bind(...values, LINES_A_PAGE, (filter.page - 1) * LINES_A_PAGE),
    env.DB.prepare(`SELECT count(*) AS n FROM activity a WHERE ${WHERE}`).bind(...values),
  ]);
  return { lines: lines.results as HistoryLine[], total: Number(count.results[0].n) };
}

const MOST_ROWS = 10_000;
/** The same lines as a spreadsheet, newest first. Times are on the workspace's clock. */
export async function historyCsv(org: Org, filter: HistoryFilter) {
  const { results } = await env.DB.prepare(`SELECT u.name, a.action, a.subject, a.created_at FROM activity a LEFT JOIN users u ON u.id = a.user_id WHERE ${WHERE} ORDER BY a.created_at DESC, a.id LIMIT ${MOST_ROWS}`).bind(...valuesOf(org, filter)).all<HistoryLine>();
  const clock = new Intl.DateTimeFormat("sv-SE", { timeZone: org.timezone, dateStyle: "short", timeStyle: "medium" });
  return writeCsv([["When", "Who", "What", "About"], ...results.map((line) => [clock.format(line.created_at), line.name ?? "", line.action, line.subject])]);
}

/** What the filter menus can offer: only people and actions that are in this workspace's history. */
export async function historyChoices(orgId: string) {
  const [people, actions] = await env.DB.batch<Record<string, string>>([
    env.DB.prepare("SELECT u.id, u.name FROM users u WHERE u.id IN (SELECT user_id FROM activity WHERE org_id = ?) ORDER BY u.name LIMIT 300").bind(orgId),
    env.DB.prepare("SELECT DISTINCT action FROM activity WHERE org_id = ? ORDER BY action LIMIT 300").bind(orgId),
  ]);
  return { people: people.results.map(({ id, name }) => [id, name] as const), actions: actions.results.map(({ action }) => action) };
}
