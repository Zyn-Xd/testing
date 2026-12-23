import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import type { ClientStatus, JobRow, Org } from "../types";
import { type Billing, type Client, type ClientType, type Contact, type LogEntry, type Person, type Task, typeKeys } from "./types";

export const PAGE = 30;
export const LOG_PAGE = 20;

export const todayIn = ({ timezone }: Org) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
/** Reads ?page=2. Anything odd is page 1. */
export const pageNumber = (value: unknown) => (typeof value === "string" && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1);

const columns = "c.*, coalesce(d.type, 'other') AS type, coalesce(d.website, '') AS website, coalesce(d.phone, '') AS phone, coalesce(d.source, '') AS source, coalesce(d.notes, '') AS notes, g.into_id";
const tables = "clients c LEFT JOIN client_details d ON d.client_id = c.id LEFT JOIN client_merges g ON g.from_id = c.id";

export const findClient = (orgId: string, id: string) => env.DB.prepare(`SELECT ${columns} FROM ${tables} WHERE c.id = ? AND c.org_id = ?`).bind(id, orgId).first<Client>();

/** Only what the client form changes, so a new contact or booking doesn’t stop someone saving. */
export const editable = ({ name, email, type, website, phone, source, notes }: Client, tags: string[]) => ({ name, email, type, website, phone, source, notes, tags });

/** The start of every change to a client. A merged client can't be changed: its records live with the one it went into. */
export async function needClient(orgId: string, id: unknown): Promise<Client> {
  const client = typeof id === "string" ? await findClient(orgId, id) : null;
  if (!client) throw new Refuse(404, "That client doesn’t exist.");
  if (client.into_id) throw new Refuse(409, `${client.name} was merged into another client.`);
  return client;
}

export type Filters = { q: string; type: ClientType | null; status: ClientStatus | null; tag: string; page: number };
export type ListedClient = Client & { tags: string | null; contact: string | null; due_on: string | null };

/** What the filters mean in the database, with the values for ?1 to ?5. Merged clients are left out. */
function matching(orgId: string, { q, type, status, tag }: Omit<Filters, "page">) {
  const where = `c.org_id = ?1 AND g.from_id IS NULL AND (?2 IS NULL OR c.status = ?2) AND (?3 IS NULL OR coalesce(d.type, 'other') = ?3)
    AND (?4 = '' OR EXISTS (SELECT 1 FROM client_tags t WHERE t.org_id = ?1 AND t.client_id = c.id AND t.tag = ?4))
    AND (?5 = '' OR instr(lower(c.name || char(10) || c.email || char(10) || coalesce(d.website, '') || char(10) || coalesce(d.phone, '')), lower(?5))
      OR EXISTS (SELECT 1 FROM client_contacts p WHERE p.org_id = ?1 AND p.client_id = c.id AND instr(lower(p.name || char(10) || p.email), lower(?5))))`;
  return { where, values: [orgId, status, type, tag, q] };
}
/** Reads the filters from an address, for the page and the spreadsheet. Anything odd is ignored. */
export function readFilters(asked: Record<string, unknown>) {
  const one = (key: string) => (typeof asked[key] === "string" ? asked[key].trim().slice(0, 100) : "");
  const query = { q: one("q"), type: one("type"), status: one("status"), tag: one("tag") };
  const filters: Omit<Filters, "page"> = { q: query.q, tag: query.tag, type: typeKeys.find((key) => key === query.type) ?? null, status: query.status === "all" ? null : query.status === "archived" ? "archived" : "active" };
  return { query, filters, filtered: Object.values(query).some(Boolean) };
}

/** One page of clients, with how many match in all. */
export async function searchClients(orgId: string, { page, ...filters }: Filters, size = PAGE) {
  const { where, values } = matching(orgId, filters);
  const [rows, total] = await env.DB.batch<ListedClient & { total: number }>([
    env.DB.prepare(
      `SELECT ${columns}, (SELECT group_concat(tag, ', ') FROM client_tags WHERE org_id = ?1 AND client_id = c.id) AS tags,
        (SELECT name FROM client_contacts WHERE org_id = ?1 AND client_id = c.id AND main = 1) AS contact,
        (SELECT min(due_on) FROM client_tasks WHERE org_id = ?1 AND client_id = c.id AND done_at IS NULL) AS due_on
      FROM ${tables} WHERE ${where} ORDER BY c.name COLLATE NOCASE, c.id LIMIT ?6 OFFSET ?7`,
    ).bind(...values, size, (page - 1) * size),
    env.DB.prepare(`SELECT count(*) AS total FROM ${tables} WHERE ${where}`).bind(...values),
  ]);
  return { clients: rows.results, total: total.results[0].total };
}

/** The clients these filters find, or every one of them, in the order they were added. */
export async function allClients(orgId: string, filters: Omit<Filters, "page"> = { q: "", type: null, status: null, tag: "" }) {
  const { where, values } = matching(orgId, filters);
  return (await env.DB.prepare(`SELECT ${columns} FROM ${tables} WHERE ${where} ORDER BY c.created_at, c.id`).bind(...values).all<Client>()).results;
}

export const tagsInUse = async (orgId: string) =>
  (await env.DB.prepare("SELECT tag FROM client_tags WHERE org_id = ? GROUP BY tag ORDER BY tag LIMIT 200").bind(orgId).all<{ tag: string }>()).results.map((row) => row.tag);
export const tagsOf = async (orgId: string, clientId: string) =>
  (await env.DB.prepare("SELECT tag FROM client_tags WHERE org_id = ? AND client_id = ? ORDER BY tag").bind(orgId, clientId).all<{ tag: string }>()).results.map((row) => row.tag);

/** Check for the money permission before calling this. */
export const billingOf = (orgId: string, clientId: string) => env.DB.prepare("SELECT address, tax_number, terms_days FROM client_billing WHERE org_id = ? AND client_id = ?").bind(orgId, clientId).first<Billing>();

export const contactsOf = async (orgId: string, clientId: string) =>
  (await env.DB.prepare("SELECT id, name, role, email, phone, main FROM client_contacts WHERE org_id = ? AND client_id = ? ORDER BY main DESC, name COLLATE NOCASE").bind(orgId, clientId).all<Contact>()).results;

export async function logOf(orgId: string, clientId: string, page: number) {
  const [rows, total] = await env.DB.batch<LogEntry & { total: number }>([
    env.DB.prepare("SELECT l.id, l.kind, l.day, l.summary, u.name AS \"by\" FROM client_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.org_id = ? AND l.client_id = ? ORDER BY l.day DESC, l.created_at DESC LIMIT ? OFFSET ?").bind(orgId, clientId, LOG_PAGE, (page - 1) * LOG_PAGE),
    env.DB.prepare("SELECT count(*) AS total FROM client_log WHERE org_id = ? AND client_id = ?").bind(orgId, clientId),
  ]);
  return { entries: rows.results as LogEntry[], total: total.results[0].total };
}

// Someone who has left the workspace no longer counts as the person doing the task.
const task = `SELECT t.id, t.client_id, c.name AS client, t.title, t.due_on, m.user_id AS assignee_id, u.name AS assignee, t.done_at
  FROM client_tasks t JOIN clients c ON c.id = t.client_id LEFT JOIN members m ON m.org_id = t.org_id AND m.user_id = t.assignee_id LEFT JOIN users u ON u.id = m.user_id`;

/** Everything still to do for a client, then the last few that were done. */
export async function tasksOf(orgId: string, clientId: string) {
  const [open, done] = await env.DB.batch<Task>([
    env.DB.prepare(`${task} WHERE t.org_id = ? AND t.client_id = ? AND t.done_at IS NULL ORDER BY t.due_on, t.created_at`).bind(orgId, clientId),
    env.DB.prepare(`${task} WHERE t.org_id = ? AND t.client_id = ? AND t.done_at IS NOT NULL ORDER BY t.done_at DESC LIMIT 10`).bind(orgId, clientId),
  ]);
  return { open: open.results, done: done.results };
}

/** Open follow-ups across active clients, up to and including a day. `who` is a member's id, "nobody", or null for everyone. */
export async function openTasks(orgId: string, { who, until, page }: { who: string | null; until: string; page: number }) {
  const where = "WHERE t.org_id = ?1 AND t.done_at IS NULL AND c.status = 'active' AND t.due_on <= ?2 AND (?3 IS NULL OR coalesce(m.user_id, 'nobody') = ?3)";
  const [rows, total] = await env.DB.batch<Task & { total: number }>([
    env.DB.prepare(`${task} ${where} ORDER BY t.due_on, t.created_at LIMIT ?4 OFFSET ?5`).bind(orgId, until, who, PAGE, (page - 1) * PAGE),
    env.DB.prepare(`SELECT count(*) AS total FROM (${task} ${where})`).bind(orgId, until, who),
  ]);
  return { tasks: rows.results as Task[], total: total.results[0].total };
}

export const peopleIn = async (orgId: string) =>
  (await env.DB.prepare("SELECT u.id, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? ORDER BY u.name COLLATE NOCASE LIMIT 500").bind(orgId).all<Person>()).results;

export async function jobsOf(orgId: string, clientId: string) {
  const [rows, total] = await env.DB.batch<JobRow & { total: number }>([
    env.DB.prepare("SELECT * FROM jobs WHERE org_id = ? AND client_id = ? ORDER BY coalesce(starts_on, '9999') DESC, created_at DESC LIMIT 50").bind(orgId, clientId),
    env.DB.prepare("SELECT count(*) AS total FROM jobs WHERE org_id = ? AND client_id = ?").bind(orgId, clientId),
  ]);
  return { jobs: rows.results as JobRow[], total: total.results[0].total };
}

/** The old details of clients merged into this one, in case something there differs. Billing is null without the money permission. */
export type Merged = Pick<Client, "id" | "name" | "email" | "website" | "phone" | "source" | "notes"> & { merged_at: number; billing: Billing | null };
export async function mergedInto(orgId: string, clientId: string, money: boolean): Promise<Merged[]> {
  const { results } = await env.DB.prepare(`SELECT ${columns}, g.created_at AS merged_at FROM ${tables} WHERE c.org_id = ? AND g.into_id = ? ORDER BY g.created_at DESC LIMIT 20`).bind(orgId, clientId).all<Client & { merged_at: number }>();
  return Promise.all(
    results.map(async ({ id, name, email, website, phone, source, notes, merged_at }) => ({ id, name, email, website, phone, source, notes, merged_at, billing: money ? await billingOf(orgId, id) : null })),
  );
}
