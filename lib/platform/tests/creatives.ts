import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { email, type Input, oneOf, text } from "../input";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { type Creative, crafts } from "./words";

const MOST = 1_000;
const columns = (member: Member) => `c.id, c.name, c.craft, c.link, c.city${can(member.role, "write") ? ", c.email, c.phone, c.notes" : ""}, (SELECT count(*) FROM test_shoot_creatives t JOIN test_shoots s ON s.id = t.shoot_id WHERE t.creative_id = c.id AND s.status = 'done') AS shoots`;

export const listCreatives = async (member: Member) =>
  (await env.DB.prepare(`SELECT ${columns(member)} FROM creatives c WHERE c.org_id = ? ORDER BY c.name COLLATE NOCASE, c.id LIMIT ${MOST}`).bind(member.org.id).all<Creative>()).results;

function read(input: Input) {
  const link = text(input.link, "The website", 300, false);
  if (link && !/^https?:\/\/[^\s]+$/i.test(link)) throw new Refuse(400, "The website should start with https://.");
  return [text(input.name, "The name", 120), oneOf(input.craft, crafts, "What they do"), email(input.email, "The email address", false), text(input.phone, "The phone number", 40, false), link, text(input.city, "The city", 80, false), text(input.notes, "The notes", 2000, false)];
}
async function need(member: Member, id: string) {
  const found = await env.DB.prepare("SELECT id, name FROM creatives WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ id: string; name: string }>();
  if (!found) throw new Refuse(404, "That person isn’t on your list.");
  return found;
}
export async function addCreative(member: Member, input: Input) {
  const values = read(input);
  const count = await env.DB.prepare("SELECT count(*) AS n FROM creatives WHERE org_id = ?").bind(member.org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST) throw new Refuse(409, `You can keep up to ${MOST} people here.`);
  const id = newId();
  await env.DB.batch([env.DB.prepare("INSERT INTO creatives (id, org_id, name, craft, email, phone, link, city, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, ...values, Date.now()), logged(member, "added a photographer or other contact", values[0], id)]);
  return id;
}
export async function saveCreative(member: Member, id: string, input: Input) {
  await need(member, id);
  const values = read(input);
  await env.DB.batch([env.DB.prepare("UPDATE creatives SET name = ?, craft = ?, email = ?, phone = ?, link = ?, city = ?, notes = ? WHERE id = ? AND org_id = ?").bind(...values, id, member.org.id), logged(member, "changed a photographer or other contact", values[0], id)]);
}
export async function deleteCreative(member: Member, id: string) {
  const { name } = await need(member, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM creatives WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted a photographer or other contact", name)]);
}
