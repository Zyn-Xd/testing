import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { readTimeText } from "../bookings/input";
import { day, type Input, items, oneOf, text } from "../input";
import { adultIfBornBy } from "../models/rules";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { type Shoot, type ShootFields, type ShootPerson, shootStates } from "./words";

/* Test shoots. They aren't bookings: nobody is charged, so they never touch options, fees or invoices. */

const PAGE = 30;
const MOST_MODELS = 20;
const MOST_PEOPLE = 20;
const names = ["title", "status", "day", "call_time", "place", "use_agreed", "chaperone", "for_models", "notes", "pictures_due", "pictures_in"] as const;

/** Adds who is on each shoot. */
async function withPeople(member: Member, shoots: (ShootFields & { id: string })[]): Promise<Shoot[]> {
  if (!shoots.length) return [];
  const ids = JSON.stringify(shoots.map(({ id }) => id));
  const [models, people] = await Promise.all([
    env.DB.prepare("SELECT t.shoot_id, m.id, m.name, coalesce(d.born_on > ?1, 0) AS minor FROM test_shoot_models t JOIN models m ON m.id = t.model_id LEFT JOIN model_details d ON d.model_id = m.id WHERE t.org_id = ?2 AND t.shoot_id IN (SELECT value FROM json_each(?3)) ORDER BY m.name").bind(adultIfBornBy(todayIn(member.org.timezone)), member.org.id, ids).all<{ shoot_id: string; id: string; name: string; minor: number }>(),
    env.DB.prepare("SELECT t.shoot_id, c.id, c.name, c.craft FROM test_shoot_creatives t JOIN creatives c ON c.id = t.creative_id WHERE t.org_id = ?1 AND t.shoot_id IN (SELECT value FROM json_each(?2)) ORDER BY c.craft <> 'photographer', c.name").bind(member.org.id, ids).all<ShootPerson & { shoot_id: string }>(),
  ]);
  return shoots.map((shoot) => ({
    ...shoot, ...(!can(member.role, "write") && { notes: "" }),
    models: models.results.filter((m) => m.shoot_id === shoot.id).map(({ id, name, minor }) => ({ id, name, minor: minor === 1 })),
    people: people.results.filter((p) => p.shoot_id === shoot.id).map(({ id, name, craft }) => ({ id, name, craft })),
  }));
}
/** Coming ones soonest first, or earlier ones latest first. */
export async function listShoots(member: Member, earlier: boolean, page: number) {
  const { results } = await env.DB.prepare(
    `SELECT id, ${names.join(", ")} FROM test_shoots WHERE org_id = ? AND ${earlier ? "(day < ? OR status = 'cancelled') ORDER BY day DESC" : "day >= ? AND status <> 'cancelled' ORDER BY day"}, call_time, id LIMIT ? OFFSET ?`,
  ).bind(member.org.id, todayIn(member.org.timezone), PAGE + 1, (page - 1) * PAGE).all<ShootFields & { id: string }>();
  return { shoots: await withPeople(member, results.slice(0, PAGE)), more: results.length > PAGE };
}
export async function getShoot(member: Member, id: string) {
  const found = await env.DB.prepare(`SELECT id, ${names.join(", ")} FROM test_shoots WHERE id = ? AND org_id = ?`).bind(id, member.org.id).first<ShootFields & { id: string }>();
  if (!found) throw new Refuse(404, "That test shoot doesn’t exist.");
  return (await withPeople(member, [found]))[0];
}

/** Ids that were ticked, each checked to belong to this workspace. */
async function readIds(orgId: string, table: "models" | "creatives", value: unknown, what: string, most: number) {
  const ids = [...new Set(items(value ?? [], what, most).map((id) => text(id, "A choice", 100)))];
  const { results } = await env.DB.prepare(`SELECT id FROM ${table} WHERE org_id = ? AND id IN (SELECT value FROM json_each(?))`).bind(orgId, JSON.stringify(ids)).all();
  if (results.length !== ids.length) throw new Refuse(404, `One of those ${what} doesn’t exist any more.`);
  return JSON.stringify(ids);
}
async function read({ org }: Member, input: Input) {
  const fields: ShootFields = {
    title: text(input.title, "The name", 160), status: oneOf(input.status ?? "planned", shootStates, "Where it stands"), day: day(input.day, "The day") as string, call_time: readTimeText(input.call_time, "The time"), place: text(input.place, "The place", 300, false),
    use_agreed: text(input.use_agreed, "How the pictures can be used", 500, false), chaperone: text(input.chaperone, "Who goes along", 200, false), for_models: text(input.for_models, "What the models should know", 2000, false), notes: text(input.notes, "The notes", 2000, false),
    pictures_due: day(input.pictures_due, "The day the pictures are due", false), pictures_in: day(input.pictures_in, "The day the pictures came", false),
  };
  if (fields.status === "done" && fields.day > todayIn(org.timezone)) throw new Refuse(400, "It hasn’t happened yet, so it can’t be done.");
  if (fields.pictures_due && fields.pictures_due < fields.day) throw new Refuse(400, "The pictures can’t be due before the shoot.");
  return { fields, models: await readIds(org.id, "models", input.models, "models", MOST_MODELS), people: await readIds(org.id, "creatives", input.people, "people", MOST_PEOPLE) };
}
const choose = (orgId: string, id: string, models: string, people: string) => [
  env.DB.prepare("DELETE FROM test_shoot_models WHERE shoot_id = ? AND org_id = ?").bind(id, orgId),
  env.DB.prepare("DELETE FROM test_shoot_creatives WHERE shoot_id = ? AND org_id = ?").bind(id, orgId),
  env.DB.prepare("INSERT INTO test_shoot_models (shoot_id, model_id, org_id) SELECT ?1, m.id, ?2 FROM models m WHERE m.org_id = ?2 AND m.id IN (SELECT value FROM json_each(?3))").bind(id, orgId, models),
  env.DB.prepare("INSERT INTO test_shoot_creatives (shoot_id, creative_id, org_id) SELECT ?1, c.id, ?2 FROM creatives c WHERE c.org_id = ?2 AND c.id IN (SELECT value FROM json_each(?3))").bind(id, orgId, people),
];

export async function addShoot(member: Member, input: Input) {
  const { fields, models, people } = await read(member, input);
  const id = newId();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO test_shoots (id, org_id, created_at, updated_at, ${names.join(", ")}) VALUES (?, ?, ?, ?, ${names.map(() => "?").join(", ")})`).bind(id, member.org.id, Date.now(), Date.now(), ...names.map((name) => fields[name])),
    ...choose(member.org.id, id, models, people),
    logged(member, "planned a test shoot", fields.title, id),
  ]);
  return id;
}
export async function saveShoot(member: Member, id: string, input: Input) {
  await getShoot(member, id);
  const { fields, models, people } = await read(member, input);
  await env.DB.batch([
    env.DB.prepare(`UPDATE test_shoots SET ${names.map((name) => `${name} = ?`).join(", ")}, updated_at = ? WHERE id = ? AND org_id = ?`).bind(...names.map((name) => fields[name]), Date.now(), id, member.org.id),
    ...choose(member.org.id, id, models, people),
    logged(member, "changed a test shoot", fields.title, id),
  ]);
}
export async function deleteShoot(member: Member, id: string) {
  const { title } = await getShoot(member, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM test_shoots WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted a test shoot", title)]);
}

export type OwnShoot = Pick<ShootFields, "title" | "day" | "call_time" | "place" | "use_agreed" | "chaperone" | "for_models"> & { id: string; people: string | null };
/** A model's coming tests, for their own page. The team's notes and the others' contact details stay out. */
export const ownShoots = async (orgId: string, modelId: string, today: string) =>
  (await env.DB.prepare(
    `SELECT s.id, s.title, s.day, s.call_time, s.place, s.use_agreed, s.chaperone, s.for_models, (SELECT group_concat(name, ', ') FROM (SELECT c.name FROM test_shoot_creatives t JOIN creatives c ON c.id = t.creative_id WHERE t.shoot_id = s.id ORDER BY c.craft <> 'photographer', c.name)) AS people
     FROM test_shoots s JOIN test_shoot_models m ON m.shoot_id = s.id WHERE s.org_id = ? AND m.model_id = ? AND s.status = 'planned' AND s.day >= ? ORDER BY s.day, s.call_time LIMIT 30`,
  ).bind(orgId, modelId, today).all<OwnShoot>()).results;
