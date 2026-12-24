import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { day, email, type Input, oneOf, text } from "../input";
import { MOST_MODELS } from "../models/profile";
import { adultIfBornBy } from "../models/rules";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { movable, needsGuardian, type Scouted, type Stage, stageNames } from "./stages";

/* Scouting. Everything needs `write`, because it holds contact details of people who haven't signed anything. The workspace's history never names them. */

const PAGE = 50;
const MOST = 5_000;
const MOST_LOG = 200;

export async function listScouted(orgId: string, stage: Stage, page: number, words: string) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM scouted WHERE org_id = ?1 AND stage = ?2 AND (?3 = '' OR instr(lower(name || ' ' || city || ' ' || found_at || ' ' || social), lower(?3)) > 0) ORDER BY next_on IS NULL, next_on, updated_at DESC, id LIMIT ?4 OFFSET ?5`,
  ).bind(orgId, stage, words, PAGE + 1, (page - 1) * PAGE).all<Scouted>();
  return { people: results.slice(0, PAGE), more: results.length > PAGE };
}
export async function countStages(orgId: string) {
  const { results } = await env.DB.prepare("SELECT stage, count(*) AS total FROM scouted WHERE org_id = ? GROUP BY stage").bind(orgId).all<{ stage: Stage; total: number }>();
  return Object.fromEntries(results.map(({ stage, total }) => [stage, total])) as Partial<Record<Stage, number>>;
}
async function need(orgId: string, id: string) {
  const found = await env.DB.prepare("SELECT * FROM scouted WHERE id = ? AND org_id = ?").bind(id, orgId).first<Scouted>();
  if (!found) throw new Refuse(404, "That person isn’t on your list.");
  return found;
}
export async function getScouted({ org }: Member, id: string) {
  const person = await need(org.id, id);
  const { results: log } = await env.DB.prepare(`SELECT id, said_by, said, created_at FROM scouted_log WHERE person_id = ? AND org_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ${MOST_LOG}`).bind(id, org.id).all<{ id: string; said_by: string; said: string; created_at: number }>();
  return { person, log, minor: person.born_on !== null && person.born_on > adultIfBornBy(todayIn(org.timezone)) };
}

function readPerson({ org }: Member, input: Input, stage: Stage) {
  const today = todayIn(org.timezone);
  const born_on = day(input.born_on, "The date of birth", false);
  if (born_on && (born_on > today || born_on < "1900-01-01")) throw new Refuse(400, "The date of birth can’t be right.");
  const next_on = day(input.next_on, "The day for the next step", false);
  const person = {
    name: text(input.name, "The name", 120), email: email(input.email, "The email address", false), phone: text(input.phone, "The phone number", 40, false), social: text(input.social, "The social account", 200, false),
    found_at: text(input.found_at, "Where you saw them", 200, false), found_by: text(input.found_by, "Who saw them", 120, false), city: text(input.city, "The city", 80, false), born_on,
    guardian_name: text(input.guardian_name, "The parent or guardian", 120, false), guardian_contact: text(input.guardian_contact, "Their email or phone", 200, false), notes: text(input.notes, "The notes", 4000, false),
    next_on, next_what: text(input.next_what, "The next step", 200, false),
  };
  guard(person, stage, today);
  return person;
}
function guard(person: Pick<Scouted, "born_on" | "guardian_name" | "guardian_contact">, stage: Stage, today: string) {
  if (needsGuardian(person, stage, adultIfBornBy(today))) throw new Refuse(409, "They’re under 18. Add a parent or guardian and how to reach them first.");
}
const fields = ["name", "email", "phone", "social", "found_at", "found_by", "city", "born_on", "guardian_name", "guardian_contact", "notes", "next_on", "next_what"] as const;

export async function addScouted(member: Member, input: Input) {
  const person = readPerson(member, input, "spotted");
  const id = newId();
  const [added] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO scouted (id, org_id, created_at, updated_at, ${fields.join(", ")}) SELECT ?1, ?2, ?3, ?3, ${fields.map((_, i) => `?${i + 5}`).join(", ")} WHERE (SELECT count(*) FROM scouted WHERE org_id = ?2) < ?4 RETURNING id`).bind(id, member.org.id, Date.now(), MOST, ...fields.map((name) => person[name])),
    logged(member, "added someone to scouting", ""),
  ]);
  if (!added.results.length) throw new Refuse(409, `You can keep up to ${MOST} people here. Delete some you won’t go ahead with.`);
  return id;
}
const open = (person: Scouted) => {
  if (person.model_id) throw new Refuse(409, "They’re a model here now. Change their details on their own page under Models.");
  return person;
};
export async function saveScouted(member: Member, id: string, input: Input) {
  const { stage } = open(await need(member.org.id, id));
  const person = readPerson(member, input, stage);
  await env.DB.prepare(`UPDATE scouted SET ${fields.map((name) => `${name} = ?`).join(", ")}, updated_at = ? WHERE id = ? AND org_id = ? AND model_id IS NULL`).bind(...fields.map((name) => person[name]), Date.now(), id, member.org.id).run();
}
/** Moves someone along, with a line about what happened. */
export async function moveScouted(member: Member, id: string, input: Input) {
  const person = open(await need(member.org.id, id));
  const stage = oneOf(input.stage, movable, "The step");
  guard(person, stage, todayIn(member.org.timezone));
  const said = text(input.said, "What happened", 1000, stage === person.stage);
  await env.DB.batch([
    env.DB.prepare("UPDATE scouted SET stage = ?1, updated_at = ?2, next_on = CASE WHEN ?1 = 'passed' THEN NULL ELSE next_on END WHERE id = ?3 AND org_id = ?4 AND model_id IS NULL").bind(stage, Date.now(), id, member.org.id),
    env.DB.prepare("INSERT INTO scouted_log (id, org_id, person_id, said_by, said, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, id, member.user.name, [stage !== person.stage && `Moved to “${stageNames[stage]}”.`, said].filter(Boolean).join(" "), Date.now()),
  ]);
}

export async function deleteScouted(member: Member, id: string) {
  await need(member.org.id, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM scouted WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted someone from scouting", "")]);
}

/** Makes them a model, once. What is known about them goes along. */
export async function signScouted(member: Member, id: string) {
  const { org } = member;
  const person = open(await need(org.id, id));
  const today = todayIn(org.timezone);
  if (!person.born_on) throw new Refuse(409, "Add their date of birth first, so under-18s get the right protection.");
  guard(person, "signed", today);
  const count = await env.DB.prepare("SELECT count(*) AS n FROM models WHERE org_id = ?").bind(org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST_MODELS) throw new Refuse(409, `A workspace can have up to ${MOST_MODELS} models.`);
  const [model, now] = [newId(), Date.now()];
  const notes = [person.notes, person.found_at && `Scouted at: ${person.found_at}`, person.social && `Social: ${person.social}`, person.guardian_name && `Parent or guardian: ${person.guardian_name}, ${person.guardian_contact}`].filter(Boolean).join("\n\n").slice(0, 4000);
  const [, saved] = await env.DB.batch([
    env.DB.prepare("INSERT INTO models (id, org_id, name, email, created_at, updated_at) SELECT ?1, org_id, name, email, ?2, ?2 FROM scouted WHERE id = ?3 AND org_id = ?4 AND model_id IS NULL").bind(model, now, id, org.id),
    env.DB.prepare("UPDATE scouted SET model_id = ?1, stage = 'signed', next_on = NULL, updated_at = ?2 WHERE id = ?3 AND org_id = ?4 AND model_id IS NULL RETURNING id").bind(model, now, id, org.id),
    env.DB.prepare("INSERT INTO model_details (model_id, org_id, phone, born_on, city, notes) SELECT id, org_id, ?, ?, ?, ? FROM models WHERE id = ?").bind(person.phone, person.born_on, person.city, notes, model),
    env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) SELECT ?1, org_id, ?2, 'signed from scouting', name, id, ?3 FROM models WHERE id = ?4").bind(newId(), member.user.id, now, model),
  ]);
  if (!saved.results.length) throw new Refuse(409, "Someone else has just done this.");
  return model;
}
