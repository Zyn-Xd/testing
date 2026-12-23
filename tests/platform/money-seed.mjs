// Puts clients, models and bookings straight into the local database, so the money tests don't depend on other modules' addresses.
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { workspace } from "./helper.mjs";

const folder = new URL("../../.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/", import.meta.url);
const file = readdirSync(folder).find((name) => name.endsWith(".sqlite") && name !== "metadata.sqlite");

export function sql(text, ...values) {
  const db = new DatabaseSync(new URL(file, folder), { timeout: 10_000 });
  try { return db.prepare(text).all(...values); } finally { db.close(); }
}

/** A workspace with a client, a model and a confirmed booking with a fee of 1,000.01. */
export async function moneyWorkspace() {
  const me = await workspace();
  const [org] = sql("SELECT id FROM orgs WHERE handle = ?", me.handle);
  const ids = { org: org.id, client: randomUUID(), model: randomUUID(), job: randomUUID() };
  sql("INSERT INTO clients (id, org_id, name, created_at, updated_at) VALUES (?, ?, 'Test client', 0, 0)", ids.client, ids.org);
  sql("INSERT INTO models (id, org_id, name, created_at, updated_at) VALUES (?, ?, 'Test model', 0, 0)", ids.model, ids.org);
  sql("INSERT INTO jobs (id, org_id, client_id, title, status, created_at, updated_at) VALUES (?, ?, ?, 'Test booking', 'confirmed', 0, 0)", ids.job, ids.org, ids.client);
  sql("INSERT INTO job_models (job_id, model_id, org_id, fee) VALUES (?, ?, ?, 100001)", ids.job, ids.model, ids.org);
  const send = (method, path, body) => me.call(method, me.api(`money/${path}`), body);
  const line = (part = {}) => ({ description: "Shoot day", quantity: 100, unit_price: 50_000, tax_rate: 2000, model_id: null, commission: 0, expense_id: null, ...part });
  const draft = async (kind = "invoice", part = {}) => {
    const made = await send("POST", "documents", { kind, client_id: ids.client, lines: [line()], ...part });
    if (made.status !== 201) throw new Error(JSON.stringify(made.data));
    return made.data.id;
  };
  const issued = async (kind, part) => {
    const id = await draft(kind, part);
    const answer = await send("POST", `documents/${id}/issue`, { version: 1 });
    if (answer.status !== 201) throw new Error(JSON.stringify(answer.data));
    return id;
  };
  const doc = (id) => sql("SELECT * FROM money_documents WHERE id = ?", id)[0];
  const invoice = (id) => sql("SELECT * FROM money_invoices WHERE id = ?", id)[0];
  const lines = (id) => sql("SELECT * FROM money_lines WHERE document_id = ? ORDER BY position", id);
  return { ...me, ids, send, line, draft, issued, doc, invoice, lines };
}
export const day = (from = 0) => new Date(Date.now() + from * 86_400_000).toISOString().slice(0, 10);
