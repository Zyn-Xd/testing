import { env } from "@/lib/server/env";
import { Refuse } from "@/lib/server/http";
import type { Lang } from "@/lib/types";
import { getCore } from "../core";
import { day, email, type Input, text } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { clash } from "./data";
import type { SiteMessage } from "./types";

const PAGE = 20;
const MOST_KEPT = 5000;
const columns = "m.id, m.name, m.email, m.company, m.day, m.message, m.lang, m.status, m.created_at, (SELECT b.id FROM models b WHERE b.id = m.model_id AND b.org_id = m.org_id) AS model_id, (SELECT b.name FROM models b WHERE b.id = m.model_id AND b.org_id = m.org_id) AS model, EXISTS (SELECT 1 FROM site_enquiries e WHERE e.message_id = m.id) AS turned";

export async function saveMessage(orgId: string, input: Input, lang: Lang) {
  const row = [newId(), orgId, text(input.name, "Your name", 80), email(input.email, "Your email address"), text(input.company, "The company", 120, false), day(input.day, "The date", false), text(input.message, "Your message", 3000), lang, Date.now(), typeof input.about === "string" ? input.about : null];
  // Only a model the website shows can be named. A full inbox refuses more, so a flood can't fill the database.
  const saved = await env.DB.prepare("INSERT INTO site_messages (id, org_id, name, email, company, day, message, lang, created_at, model_id) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, (SELECT s.model_id FROM site_models s JOIN models a ON a.id = s.model_id AND a.org_id = s.org_id WHERE s.org_id = ?2 AND s.model_id = ?10 AND a.status = 'active') WHERE (SELECT count(*) FROM site_messages WHERE org_id = ?2) < ?11 RETURNING id")
    .bind(...row, MOST_KEPT)
    .first();
  if (!saved) throw new Refuse(503, "The inbox is full. Please get in touch another way.");
}

export async function listMessages(orgId: string, status: SiteMessage["status"], page: number) {
  const { results } = await env.DB.prepare(`SELECT ${columns} FROM site_messages m WHERE m.org_id = ? AND m.status = ? ORDER BY m.created_at DESC, m.id LIMIT ? OFFSET ?`).bind(orgId, status, PAGE + 1, (page - 1) * PAGE).all<SiteMessage>();
  return { messages: results.slice(0, PAGE), more: results.length > PAGE };
}
export const countOpen = async (orgId: string) => (await env.DB.prepare("SELECT count(*) AS n FROM site_messages WHERE org_id = ? AND status = 'open'").bind(orgId).first<{ n: number }>())?.n ?? 0;

export async function getMessage(orgId: string, id: string) {
  const row = await env.DB.prepare(`SELECT ${columns} FROM site_messages m WHERE m.id = ? AND m.org_id = ?`).bind(id, orgId).first<SiteMessage>();
  if (!row) throw new Refuse(404, "That message doesn’t exist.");
  return row;
}

/** Makes a client (or uses one you have) and an enquiry from a message, all together and only once. */
export async function turnIntoEnquiry(member: Member, messageId: string, input: Input) {
  const { id: orgId } = member.org;
  const message = await getMessage(orgId, messageId);
  const title = text(input.title, "The enquiry’s name", 120);
  const existing = input.client ? await getCore("clients", orgId, input.client) : null;
  const client = existing ?? { id: newId(), name: text(input.name, "The client’s name", 120), email: email(input.email, "The client’s email", false) };
  const jobId = newId();
  const now = Date.now();
  try {
    await env.DB.batch([
      ...(existing ? [] : [env.DB.prepare("INSERT INTO clients (id, org_id, name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").bind(client.id, orgId, client.name, client.email, now, now)]),
      env.DB.prepare("INSERT INTO jobs (id, org_id, client_id, title, status, starts_on, ends_on, created_at, updated_at) VALUES (?, ?, ?, ?, 'enquiry', ?, ?, ?, ?)").bind(jobId, orgId, client.id, title, message.day, message.day, now, now),
      ...(message.model_id ? [env.DB.prepare("INSERT INTO job_models (job_id, model_id, org_id) VALUES (?, ?, ?)").bind(jobId, message.model_id, orgId)] : []),
      // A second try breaks this table's primary key, which undoes the whole batch.
      env.DB.prepare("INSERT INTO site_enquiries (message_id, org_id, client_id, job_id, created_at) VALUES (?, ?, ?, ?, ?)").bind(message.id, orgId, client.id, jobId, now),
      env.DB.prepare("UPDATE site_messages SET status = 'done' WHERE id = ? AND org_id = ?").bind(message.id, orgId),
      logged(member, "added an enquiry from the website", title, jobId),
    ]);
  } catch (error) {
    if (clash(error)) throw new Refuse(409, "This message is already an enquiry.");
    throw error;
  }
  return { client: client.id, job: jobId };
}
