import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, text } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { feesOk, historyName, likeText, needFees } from "./access";
import { badBlanks, blanksIn, cleanText, cleanValue } from "./format";
import { loggedIf } from "./record";
import { starters } from "./starters";
import { MOST_BLANKS, MOST_TEXT, PAGE, type Template, type TemplateLine, type TemplateVersion } from "./types";

type Row = { id: string; name: string; starter: number; fees: number; archived: number; version: number; updated_at: number };
const line = (row: Row): TemplateLine => ({ id: row.id, name: row.name, starter: row.starter === 1, fees: row.fees === 1, archived: row.archived === 1, version: row.version, updatedAt: row.updated_at });
const missing = () => new Refuse(404, "That template doesn’t exist.");
const MOST_TEMPLATES = 500;

/** Reads the text of a contract or template, and refuses what couldn't be shown properly. */
export function readBody(value: unknown) {
  const body = cleanText(text(value, "The text", MOST_TEXT));
  const [bad] = badBlanks(body);
  if (bad) throw new Refuse(400, `“${bad}” isn’t a blank. Use small letters, numbers and _ in curly brackets, such as {client_name}.`);
  if (blanksIn(body).length > MOST_BLANKS) throw new Refuse(400, `You can have up to ${MOST_BLANKS} different blanks.`);
  return body;
}

export async function listTemplates(member: Member, { search = "", archived = false, page = 1 }) {
  const { results } = await env.DB.prepare("SELECT id, name, starter, fees, archived, version, updated_at FROM contract_templates WHERE org_id = ?1 AND (fees = 0 OR ?2 = 1) AND archived = ?3 AND name LIKE ?4 ESCAPE '\\' ORDER BY name, id LIMIT ?5 OFFSET ?6")
    .bind(member.org.id, feesOk(member), archived ? 1 : 0, likeText(search), PAGE + 1, (page - 1) * PAGE)
    .all<Row>();
  return { templates: results.slice(0, PAGE).map(line), more: results.length > PAGE };
}
/** Every template in use, for the picker. */
export const templateChoices = async (member: Member) =>
  (await env.DB.prepare("SELECT id, name FROM contract_templates WHERE org_id = ? AND (fees = 0 OR ? = 1) AND archived = 0 ORDER BY name LIMIT ?").bind(member.org.id, feesOk(member), MOST_TEMPLATES).all<{ id: string; name: string }>()).results;

export async function getTemplate(member: Member, id: unknown): Promise<Template> {
  const row = await env.DB.prepare("SELECT t.id, t.name, t.starter, t.fees, t.archived, t.version, t.updated_at, v.body FROM contract_templates t JOIN contract_template_versions v ON v.template_id = t.id AND v.version = t.version WHERE t.id = ? AND t.org_id = ? AND (t.fees = 0 OR ? = 1)")
    .bind(typeof id === "string" ? id : "", member.org.id, feesOk(member))
    .first<Row & { body: string }>();
  if (!row) throw missing();
  return { ...line(row), body: row.body };
}
/** Call getTemplate first: it decides whether this person may see the template at all. */
export const listVersions = async (member: Member, id: string, page = 1) => {
  const { results } = await env.DB.prepare("SELECT version, note, made_by AS madeBy, created_at AS createdAt FROM contract_template_versions WHERE template_id = ? AND org_id = ? ORDER BY version DESC LIMIT ? OFFSET ?").bind(id, member.org.id, PAGE + 1, (page - 1) * PAGE).all<TemplateVersion>();
  return { versions: results.slice(0, PAGE), more: results.length > PAGE };
};
export async function getVersion(member: Member, id: string, version: number) {
  await getTemplate(member, id);
  const row = await env.DB.prepare("SELECT version, body, note, made_by AS madeBy, created_at AS createdAt FROM contract_template_versions WHERE template_id = ? AND org_id = ? AND version = ?").bind(id, member.org.id, version).first<TemplateVersion & { body: string }>();
  if (!row) throw new Refuse(404, "That version doesn’t exist.");
  return row;
}

function readFees(member: Member, value: unknown) {
  if (value === true) needFees(member, "Only people who can see fees can mark a template as containing them.");
  return value === true ? 1 : 0;
}

/** Makes a template from one of our starting texts, or from someone's own. */
export async function createTemplate(member: Member, input: Input) {
  const starter = input.starter === undefined ? null : starters.find((s) => s.key === input.starter);
  if (starter === undefined) throw new Refuse(400, "That starting text doesn’t exist.");
  const name = starter ? starter.name : cleanValue(text(input.name, "The name", 120));
  const body = starter ? starter.body : readBody(input.body);
  const fees = starter ? 0 : readFees(member, input.fees);
  const count = await env.DB.prepare("SELECT count(*) AS n FROM contract_templates WHERE org_id = ?").bind(member.org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST_TEMPLATES) throw new Refuse(409, `You can have up to ${MOST_TEMPLATES} templates.`);
  const id = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO contract_templates (id, org_id, name, starter, fees, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, name, starter ? 1 : 0, fees, now, now),
    env.DB.prepare("INSERT INTO contract_template_versions (template_id, version, org_id, body, made_by, created_at) VALUES (?, 1, ?, ?, ?, ?)").bind(id, member.org.id, body, member.user.name, now),
    logged(member, "added a contract template", historyName(name, fees === 1), id),
  ]);
  return { id };
}

/** Saves the next version. Old versions stay, and contracts already made don't change. */
export async function saveTemplate(member: Member, id: string, input: Input) {
  const before = await getTemplate(member, id);
  if (input.version !== before.version) throw new Refuse(409, "Someone else saved this template. Copy your changes, then load the page again.");
  const name = cleanValue(text(input.name, "The name", 120));
  const body = readBody(input.body);
  const note = cleanValue(text(input.note, "The note", 200, false));
  const fees = readFees(member, input.fees);
  const now = Date.now();
  const mine = [id, member.org.id, before.version] as const;
  const [, saved] = await env.DB.batch<{ version: number }>([
    env.DB.prepare("INSERT INTO contract_template_versions (template_id, version, org_id, body, note, made_by, created_at) SELECT id, version + 1, org_id, ?, ?, ?, ? FROM contract_templates WHERE id = ? AND org_id = ? AND version = ?").bind(body, note, member.user.name, now, ...mine),
    env.DB.prepare("UPDATE contract_templates SET name = ?, fees = ?, version = version + 1, updated_at = ? WHERE id = ? AND org_id = ? AND version = ? RETURNING version").bind(name, fees, now, ...mine),
    loggedIf(member, "changed a contract template", historyName(name, fees === 1), id, "EXISTS (SELECT 1 FROM contract_template_versions WHERE template_id = ? AND version = ? AND created_at = ? AND made_by = ?)", id, before.version + 1, now, member.user.name),
  ]);
  if (!saved.results.length) throw new Refuse(409, "Someone else saved this template. Copy your changes, then load the page again.");
  return { version: saved.results[0].version };
}

/** Puts a template away, or brings it back. It is never deleted, because contracts point to it. */
export async function archiveTemplate(member: Member, id: string, archived: boolean) {
  const { name, fees } = await getTemplate(member, id);
  const next = archived ? 1 : 0;
  await env.DB.batch([
    loggedIf(member, archived ? "put away a contract template" : "brought back a contract template", historyName(name, fees), id, "EXISTS (SELECT 1 FROM contract_templates WHERE id = ? AND archived <> ?)", id, next),
    env.DB.prepare("UPDATE contract_templates SET archived = ?, updated_at = ? WHERE id = ? AND org_id = ? AND archived <> ?").bind(next, Date.now(), id, member.org.id, next),
  ]);
}
