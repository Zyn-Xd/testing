// Records and roles the contracts tests need, written straight into the test database on this computer,
// so these tests don't depend on the modules that normally make them.
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { workspace } from "./helper.mjs";

const folder = new URL("../../.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/", import.meta.url);
/** Runs one statement and gives back its rows. */
export function sql(text, ...values) {
  const file = readdirSync(folder).find((n) => n.endsWith(".sqlite") && n !== "metadata.sqlite");
  const db = new DatabaseSync(new URL(file, folder), { timeout: 5000 });
  try { return db.prepare(text).all(...values); } finally { db.close(); }
}
export const orgId = (me) => sql("SELECT id FROM orgs WHERE handle = ?", me.handle)[0].id;
/** Another account with a role in someone's workspace. Its calls go to that workspace. */
export async function colleague(me, role) {
  const other = await workspace();
  sql("INSERT INTO members (org_id, user_id, role, created_at) SELECT ?, id, ?, ? FROM users WHERE email = ?", orgId(me), role, Date.now(), other.email);
  return { ...other, api: me.api, page: me.page };
}
/** A client, a model and a two-day job with a fee of 1,250.50. */
export function records(me) {
  const org = orgId(me);
  const [client, model, job, now] = [randomUUID(), randomUUID(), randomUUID(), Date.now()];
  sql("INSERT INTO clients (id, org_id, name, email, created_at, updated_at) VALUES (?, ?, 'Client **One**', 'client@example.com', ?, ?)", client, org, now, now);
  sql("INSERT INTO models (id, org_id, name, email, created_at, updated_at) VALUES (?, ?, 'Model One', 'model@example.com', ?, ?)", model, org, now, now);
  sql("INSERT INTO jobs (id, org_id, client_id, title, starts_on, ends_on, created_at, updated_at) VALUES (?, ?, ?, 'Spring pictures', '2027-03-01', '2027-03-02', ?, ?)", job, org, client, now, now);
  sql("INSERT INTO job_models (job_id, model_id, org_id, fee) VALUES (?, ?, ?, 125050)", job, model, org);
  return { client, model, job };
}
export const daysFromNow = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
/** A template with this text, and a draft made from it with these signers. */
export async function draft(me, { body = "Hello {thing}.", values = { thing: "world" }, signers = [{ name: "Ann", part: "Model" }], ...rest } = {}) {
  const template = await me.call("POST", me.api("contracts/templates"), { name: "Plain", body });
  const made = await me.call("POST", me.api("contracts/documents"), { templateId: template.data.id, title: "Test contract" });
  if (made.status !== 201) throw new Error(JSON.stringify([template.data, made.data]));
  const path = me.api(`contracts/documents/${made.data.id}`);
  const now = (await me.call("GET", path)).data;
  const saved = await me.call("PUT", path, { revision: now.revision, title: now.title, body, values, signers, ...rest });
  if (saved.status !== 200) throw new Error(JSON.stringify(saved.data));
  return { path, doc: saved.data, template: template.data.id };
}
/** The same, sent. Gives each signer's link. */
export async function sent(me, options = {}) {
  const made = await draft(me, options);
  const answer = await me.call("POST", `${made.path}/send`, { revision: made.doc.revision, signBy: options.signBy ?? daysFromNow(10) });
  if (answer.status !== 200) throw new Error(JSON.stringify(answer.data));
  const doc = (await me.call("GET", made.path)).data;
  return { ...made, doc, links: answer.data.links.map((l) => l.path) };
}
