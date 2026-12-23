import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import type { ClientInput, ContactInput } from "./input";
import type { Billing } from "./types";

export const MOST_CLIENTS = 5000;
const MOST = { client_contacts: 50, client_log: 5000, client_tasks: 500 };
type Owned = keyof typeof MOST;
const names = { client_contacts: "contact", client_log: "log entry", client_tasks: "follow-up" };

export async function roomFor(orgId: string, more: number) {
  const row = await env.DB.prepare("SELECT count(*) AS total FROM clients WHERE org_id = ?").bind(orgId).first<{ total: number }>();
  if ((row?.total ?? 0) + more > MOST_CLIENTS) throw new Refuse(409, `A workspace can have up to ${MOST_CLIENTS} clients.`);
}

export const saveDetails = (orgId: string, clientId: string, { type, website, phone, source, notes }: ClientInput) =>
  env.DB.prepare(
    `INSERT INTO client_details (client_id, org_id, type, website, phone, source, notes) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (client_id) DO UPDATE SET type = excluded.type, website = excluded.website, phone = excluded.phone, source = excluded.source, notes = excluded.notes`,
  ).bind(clientId, orgId, type, website, phone, source, notes);
export const addTags = (orgId: string, clientId: string, tags: string[]) =>
  env.DB.prepare("INSERT INTO client_tags (client_id, org_id, tag) SELECT ?, ?, value FROM json_each(?)").bind(clientId, orgId, JSON.stringify(tags));
export const saveBilling = (orgId: string, clientId: string, { address, tax_number, terms_days }: Billing) =>
  env.DB.prepare(
    `INSERT INTO client_billing (client_id, org_id, address, tax_number, terms_days) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (client_id) DO UPDATE SET address = excluded.address, tax_number = excluded.tax_number, terms_days = excluded.terms_days`,
  ).bind(clientId, orgId, address, tax_number, terms_days);

export async function addClient(member: Member, input: ClientInput) {
  const { org } = member;
  await roomFor(org.id, 1);
  const id = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO clients (id, org_id, name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, org.id, input.name, input.email, now, now),
    saveDetails(org.id, id, input),
    addTags(org.id, id, input.tags),
    logged(member, "added the client", input.name, id),
  ]);
  return id;
}

export const changeClient = (member: Member, id: string, input: ClientInput) =>
  env.DB.batch([
    env.DB.prepare("UPDATE clients SET name = ?, email = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(input.name, input.email, Date.now(), id, member.org.id),
    saveDetails(member.org.id, id, input),
    env.DB.prepare("DELETE FROM client_tags WHERE client_id = ? AND org_id = ?").bind(id, member.org.id),
    addTags(member.org.id, id, input.tags),
    logged(member, "changed the client", input.name, id),
  ]);

/** Adds a row that belongs to a client. The checks are in the SQL, so nothing lands on a client that is merged at the same moment. */
async function add(table: Owned, orgId: string, clientId: string, values: Record<string, string | number | null>, after: (id: string) => Statement[] = () => []) {
  const row = { id: newId(), org_id: orgId, client_id: clientId, created_at: Date.now(), ...values };
  const keys = Object.keys(row);
  const [added] = await env.DB.batch<{ id: string }>([
    env.DB.prepare(
      `INSERT INTO ${table} (${keys.join(", ")}) SELECT ${keys.map(() => "?").join(", ")}
      WHERE NOT EXISTS (SELECT 1 FROM client_merges WHERE from_id = ?) AND (SELECT count(*) FROM ${table} WHERE org_id = ? AND client_id = ?) < ? RETURNING id`,
    ).bind(...Object.values(row), clientId, orgId, clientId, MOST[table]),
    ...after(row.id),
  ]);
  if (!added.results.length) throw new Refuse(409, `That couldn’t be added. A client can have up to ${MOST[table]} of these, and none once it’s merged.`);
  return row.id;
}

/** Checks that a row belongs to this client in this workspace. */
export async function needOwned(table: Owned, orgId: string, clientId: string, id: string) {
  const row = await env.DB.prepare(`SELECT 1 AS ok FROM ${table} WHERE id = ? AND client_id = ? AND org_id = ?`).bind(id, clientId, orgId).first();
  if (!row) throw new Refuse(404, `That ${names[table]} doesn’t exist.`);
}
export async function removeOwned(table: Exclude<Owned, "client_contacts">, orgId: string, clientId: string, id: string) {
  await needOwned(table, orgId, clientId, id);
  await env.DB.prepare(`DELETE FROM ${table} WHERE id = ? AND client_id = ? AND org_id = ?`).bind(id, clientId, orgId).run();
}

/* Contacts. A client with any contacts always has exactly one main one. */
const noMain = (orgId: string, clientId: string) => env.DB.prepare("UPDATE client_contacts SET main = 0 WHERE org_id = ? AND client_id = ? AND main = 1").bind(orgId, clientId);
const someMain = (orgId: string, clientId: string) =>
  env.DB.prepare(
    `UPDATE client_contacts SET main = 1 WHERE id = (SELECT id FROM client_contacts WHERE org_id = ?1 AND client_id = ?2 ORDER BY created_at, id LIMIT 1)
    AND NOT EXISTS (SELECT 1 FROM client_contacts WHERE org_id = ?1 AND client_id = ?2 AND main = 1)`,
  ).bind(orgId, clientId);

const makeMain = (orgId: string, clientId: string, id: string) => [
  noMain(orgId, clientId),
  env.DB.prepare("UPDATE client_contacts SET main = 1 WHERE id = ? AND org_id = ? AND client_id = ?").bind(id, orgId, clientId),
  someMain(orgId, clientId),
];

type ContactChange = ContactInput & { main: boolean };
export const addContact = (orgId: string, clientId: string, { main, ...contact }: ContactChange) =>
  add("client_contacts", orgId, clientId, contact, (id) => (main ? makeMain(orgId, clientId, id) : [someMain(orgId, clientId)]));
export const changeContact = (orgId: string, clientId: string, id: string, { main, name, role, email, phone }: ContactChange) =>
  env.DB.batch([
    env.DB.prepare("UPDATE client_contacts SET name = ?, role = ?, email = ?, phone = ? WHERE id = ? AND org_id = ? AND client_id = ?").bind(name, role, email, phone, id, orgId, clientId),
    ...(main ? makeMain(orgId, clientId, id) : []),
  ]);
export const removeContact = (orgId: string, clientId: string, id: string) =>
  env.DB.batch([env.DB.prepare("DELETE FROM client_contacts WHERE id = ? AND org_id = ? AND client_id = ?").bind(id, orgId, clientId), someMain(orgId, clientId)]);

/* The log and follow-ups */
export const addEntry = ({ org, user }: Member, clientId: string, entry: { kind: string; day: string; summary: string }) => add("client_log", org.id, clientId, { ...entry, user_id: user.id });
export const addTask = (orgId: string, clientId: string, task: { title: string; due_on: string; assignee_id: string | null }) => add("client_tasks", orgId, clientId, task);

/** An empty value means nobody. Anyone else has to belong to the workspace. */
export async function needAssignee(orgId: string, value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const row = typeof value === "string" ? await env.DB.prepare("SELECT user_id FROM members WHERE org_id = ? AND user_id = ?").bind(orgId, value).first<{ user_id: string }>() : null;
  if (!row) throw new Refuse(404, "That person isn’t in this workspace.");
  return row.user_id;
}
