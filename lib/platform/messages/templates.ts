import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, oneOf, text } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { starters, subjects, type Subject, type Template, unknownGaps } from "./words";

const MOST = 100;

export const listTemplates = async (orgId: string, about?: Subject) =>
  (await env.DB.prepare("SELECT id, name, about, subject, body FROM message_templates WHERE org_id = ? AND (?2 IS NULL OR about = ?2) ORDER BY name").bind(orgId, about ?? null).all<Template>()).results;
export async function getTemplate(orgId: string, id: string) {
  const found = await env.DB.prepare("SELECT id, name, about, subject, body FROM message_templates WHERE id = ? AND org_id = ?").bind(id, orgId).first<Template>();
  if (!found) throw new Refuse(404, "That template doesn’t exist.");
  return found;
}

function read(input: Input): Omit<Template, "id"> {
  const about = oneOf(input.about, subjects, "What it’s about");
  const template = { name: text(input.name, "The name", 80), about, subject: text(input.subject, "The subject", 200), body: text(input.body, "The message", 5000) };
  const unknown = unknownGaps(about, `${template.subject}\n${template.body}`);
  if (unknown.length) throw new Refuse(400, `${unknown.join(", ")} can’t be filled in for this kind of message.`);
  return template;
}
/** A name is used once in each workspace, so the list stays readable. */
const nameTaken = (error: unknown): never => { throw String(error).includes("UNIQUE") ? new Refuse(409, "There is already a template with that name.") : error; };

export async function addTemplate(member: Member, input: Input) {
  const t = read(input);
  const id = newId();
  const [made] = await env.DB.batch([
    env.DB.prepare("INSERT INTO message_templates (id, org_id, name, about, subject, body, updated_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT count(*) FROM message_templates WHERE org_id = ?2) < ?8 RETURNING id").bind(id, member.org.id, t.name, t.about, t.subject, t.body, Date.now(), MOST),
    logged(member, "added the message template", t.name),
  ]).catch(nameTaken);
  if (!made.results.length) throw new Refuse(409, `You can have up to ${MOST} templates.`);
  return id;
}
export async function changeTemplate(member: Member, id: string, input: Input) {
  await getTemplate(member.org.id, id);
  const t = read(input);
  await env.DB.batch([
    env.DB.prepare("UPDATE message_templates SET name = ?, about = ?, subject = ?, body = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(t.name, t.about, t.subject, t.body, Date.now(), id, member.org.id),
    logged(member, "changed the message template", t.name),
  ]).catch(nameTaken);
}
export async function deleteTemplate(member: Member, id: string) {
  const { name } = await getTemplate(member.org.id, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM message_templates WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted the message template", name)]);
}
/** Adds the examples a new workspace can start from. Ones it already has by name are left alone. */
export async function addStarters(member: Member) {
  await env.DB.batch([
    ...starters.map((t) => env.DB.prepare("INSERT INTO message_templates (id, org_id, name, about, subject, body, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (org_id, name) DO NOTHING").bind(newId(), member.org.id, t.name, t.about, t.subject, t.body, Date.now())),
    logged(member, "added the example message templates", ""),
  ]);
}
