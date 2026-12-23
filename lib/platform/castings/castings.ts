import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { day, type Input, items, object, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { canBook, nextStatuses, statusNames } from "./rules";
import { changedMeanwhile, loggedIfChanged, refuseFor } from "./save";
import type { Brief, Casting, CastingDetail, CastingLine, CastingStatus, Note, Person, Role, Score, Slot } from "./types";

export const PAGE = 20;
const MOST_ROLES = 20;

export async function listCastings(orgId: string, { status, client, search, page }: { status: string; client: string; search: string; page: number }) {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.title, c.status, k.name AS client_name, c.shoot_from, c.shoot_to, c.deadline,
      (SELECT count(*) FROM casting_people p WHERE p.casting_id = c.id) AS people,
      (SELECT count(*) FROM casting_people p WHERE p.casting_id = c.id AND p.stage = 'chosen') AS chosen,
      (SELECT coalesce(sum(r.wanted), 0) FROM casting_roles r WHERE r.casting_id = c.id) AS wanted
    FROM castings c LEFT JOIN clients k ON k.id = c.client_id AND k.org_id = c.org_id
    WHERE c.org_id = ?1 AND (?2 = '' OR c.status = ?2) AND (?3 = '' OR c.client_id = ?3) AND (?4 = '' OR instr(lower(c.title), lower(?4)) > 0)
    ORDER BY c.created_at DESC, c.id LIMIT ?5 OFFSET ?6`,
  ).bind(orgId, status, client, search, PAGE + 1, (page - 1) * PAGE).all<CastingLine>();
  return { castings: results.slice(0, PAGE), more: results.length > PAGE };
}
/** The newest castings, for a menu. */
export const castingChoices = async (orgId: string) =>
  (await env.DB.prepare("SELECT id, title AS name FROM castings WHERE org_id = ? ORDER BY created_at DESC LIMIT 200").bind(orgId).all<{ id: string; name: string }>()).results;

export async function getCasting(orgId: string, id: string): Promise<Casting> {
  const casting = await env.DB.prepare(
    `SELECT c.id, c.title, c.client_id, c.brief, c.location, c.shoot_from, c.shoot_to, c.deadline, c.status, c.job_id, k.name AS client_name, j.title AS job_title
    FROM castings c LEFT JOIN clients k ON k.id = c.client_id AND k.org_id = c.org_id LEFT JOIN jobs j ON j.id = c.job_id AND j.org_id = c.org_id
    WHERE c.id = ? AND c.org_id = ?`,
  ).bind(id, orgId).first<Casting>();
  if (!casting) throw new Refuse(404, "That casting doesn’t exist.");
  return casting;
}
const rolesOf = async (orgId: string, id: string) =>
  (await env.DB.prepare("SELECT id, name, wanted, needs FROM casting_roles WHERE casting_id = ? AND org_id = ? ORDER BY position").bind(id, orgId).all<Role>()).results;

export async function castingDetail(orgId: string, id: string): Promise<CastingDetail> {
  const casting = await getCasting(orgId, id);
  const all = async <T>(sql: string) => (await env.DB.prepare(sql).bind(id, orgId).all<T>()).results;
  const [roles, people, scores, notes, slots, packages] = await Promise.all([
    rolesOf(orgId, id),
    all<Omit<Person, "scores">>("SELECT p.id, p.role_id, p.model_id, m.name, p.stage, i.invited_at, i.answer, i.note AS reply FROM casting_people p JOIN models m ON m.id = p.model_id LEFT JOIN casting_invites i ON i.person_id = p.id WHERE p.casting_id = ? AND p.org_id = ? ORDER BY m.name, p.id"),
    all<Score & { person_id: string }>("SELECT s.person_id, s.user_id, u.name, s.score FROM casting_scores s JOIN casting_people p ON p.id = s.person_id JOIN users u ON u.id = s.user_id WHERE p.casting_id = ? AND s.org_id = ? ORDER BY u.name, u.id"),
    all<Note>("SELECT n.id, m.name AS person_name, n.user_id, u.name AS author, n.body, n.created_at FROM casting_notes n LEFT JOIN casting_people p ON p.id = n.person_id LEFT JOIN models m ON m.id = p.model_id LEFT JOIN users u ON u.id = n.user_id WHERE n.casting_id = ? AND n.org_id = ? ORDER BY n.created_at DESC, n.id"),
    all<Slot>("SELECT s.id, s.person_id, m.name AS person_name, s.day, s.starts, s.ends, s.place FROM casting_slots s LEFT JOIN casting_people p ON p.id = s.person_id LEFT JOIN models m ON m.id = p.model_id WHERE s.casting_id = ? AND s.org_id = ? ORDER BY s.day, s.starts, s.place"),
    all<{ id: string; title: string }>("SELECT id, title FROM packages WHERE casting_id = ? AND org_id = ? ORDER BY created_at DESC LIMIT 50"),
  ]);
  const scoresOf = Map.groupBy(scores, (score) => score.person_id);
  return { casting, roles, people: people.map((person) => ({ ...person, scores: (scoresOf.get(person.id) ?? []).map(({ user_id, name, score }) => ({ user_id, name, score })) })), notes, slots, packages };
}

type RoleInput = Omit<Role, "id"> & { id: string | null };
async function readBrief(orgId: string, input: Input): Promise<{ brief: Brief; roles: RoleInput[] }> {
  const brief: Brief = {
    title: text(input.title, "The title", 120),
    client_id: input.client_id ? (await getCore("clients", orgId, input.client_id)).id : null,
    brief: text(input.brief, "The description", 5000, false),
    location: text(input.location, "The location", 200, false),
    shoot_from: day(input.shoot_from, "The first shoot day", false),
    shoot_to: day(input.shoot_to, "The last shoot day", false),
    deadline: day(input.deadline, "The deadline", false),
  };
  if (brief.shoot_to && !brief.shoot_from) throw new Refuse(400, "Add the first shoot day too.");
  if (brief.shoot_from && brief.shoot_to && brief.shoot_to < brief.shoot_from) throw new Refuse(400, "The last shoot day is before the first.");
  const roles = items(input.roles, "roles", MOST_ROLES).map(object).map((role) => ({
    id: typeof role.id === "string" ? role.id : null,
    name: text(role.name, "The role’s name", 120),
    wanted: whole(role.wanted, "How many people the role needs", 1, 100),
    needs: text(role.needs, "What the role needs", 1000, false),
  }));
  return { brief, roles };
}
/** Makes the saved roles match the form: gone ones are deleted, the rest added or updated in order. */
function saveRoles(orgId: string, castingId: string, roles: RoleInput[]) {
  const list = JSON.stringify(roles.map((role) => ({ ...role, id: role.id ?? newId() })));
  return [
    env.DB.prepare("DELETE FROM casting_roles WHERE casting_id = ? AND org_id = ? AND id NOT IN (SELECT value ->> 'id' FROM json_each(?))").bind(castingId, orgId, list),
    env.DB.prepare(
      `INSERT INTO casting_roles (id, org_id, casting_id, name, wanted, needs, position)
      SELECT r.value ->> 'id', c.org_id, c.id, r.value ->> 'name', r.value ->> 'wanted', r.value ->> 'needs', r.key FROM castings c JOIN json_each(?) r WHERE c.id = ? AND c.org_id = ?
      ON CONFLICT (id) DO UPDATE SET name = excluded.name, wanted = excluded.wanted, needs = excluded.needs, position = excluded.position WHERE casting_roles.casting_id = excluded.casting_id`,
    ).bind(list, castingId, orgId),
  ];
}

export async function createCasting(member: Member, input: Input) {
  const { brief, roles } = await readBrief(member.org.id, input);
  const id = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO castings (id, org_id, client_id, title, brief, location, shoot_from, shoot_to, deadline, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, member.org.id, brief.client_id, brief.title, brief.brief, brief.location, brief.shoot_from, brief.shoot_to, brief.deadline, now, now),
    ...saveRoles(member.org.id, id, roles.map((role) => ({ ...role, id: null }))),
    logged(member, "Started a casting", brief.title, id),
  ]);
  return id;
}

/** Starts a new draft from an earlier casting: its client, brief and roles. Dates, people, notes and appointments belong to the first one. */
export async function copyCasting(member: Member, id: string) {
  const { org } = member;
  const casting = await getCasting(org.id, id);
  const made = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO castings (id, org_id, client_id, title, brief, location, created_at, updated_at)
      SELECT ?1, c.org_id, (SELECT k.id FROM clients k WHERE k.id = c.client_id AND k.org_id = c.org_id AND k.status = 'active'), c.title, c.brief, c.location, ?2, ?2 FROM castings c WHERE c.id = ?3 AND c.org_id = ?4`,
    ).bind(made, now, id, org.id),
    env.DB.prepare("INSERT INTO casting_roles (id, org_id, casting_id, name, wanted, needs, position) SELECT lower(hex(randomblob(16))), org_id, ?1, name, wanted, needs, position FROM casting_roles WHERE casting_id = ?2 AND org_id = ?3").bind(made, id, org.id),
    logged(member, "Copied a casting", casting.title, made),
  ]);
  return made;
}

export async function updateCasting(member: Member, id: string, input: Input) {
  await getCasting(member.org.id, id);
  const { brief, roles } = await readBrief(member.org.id, input);
  const known = new Set((await rolesOf(member.org.id, id)).map((role) => role.id));
  const sent = roles.flatMap((role) => role.id ?? []);
  if (sent.some((role) => !known.has(role))) throw new Refuse(404, "That role doesn’t exist.");
  if (new Set(sent).size !== sent.length) throw new Refuse(400, "A role is in the list twice.");
  await env.DB.batch([
    env.DB.prepare("UPDATE castings SET client_id = ?, title = ?, brief = ?, location = ?, shoot_from = ?, shoot_to = ?, deadline = ?, updated_at = ? WHERE id = ? AND org_id = ?")
      .bind(brief.client_id, brief.title, brief.brief, brief.location, brief.shoot_from, brief.shoot_to, brief.deadline, Date.now(), id, member.org.id),
    loggedIfChanged(member, "Changed a casting", brief.title, id),
    ...saveRoles(member.org.id, id, roles),
  ]).catch(refuseFor({
    casting_role_too_small: "A role can’t want fewer people than you’ve already chosen for it.",
    "FOREIGN KEY": "A role you removed still has people in it. Remove them first.",
  }));
}

export async function deleteCasting(member: Member, id: string) {
  const casting = await getCasting(member.org.id, id);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM castings WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    loggedIfChanged(member, "Deleted a casting", casting.title, id),
  ]);
}

export async function setStatus(member: Member, id: string, to: CastingStatus) {
  const casting = await getCasting(member.org.id, id);
  if (!nextStatuses(casting.status, casting.job_id !== null).includes(to)) throw new Refuse(409, casting.job_id ? "This casting is already a booking, so it stays closed." : `A casting that is ${statusNames[casting.status].toLowerCase()} can’t be changed to ${statusNames[to].toLowerCase()}.`);
  if (to === "open" && !(await rolesOf(member.org.id, id)).length) throw new Refuse(409, "Add at least one role before you open it.");
  const [changed] = await env.DB.batch([
    env.DB.prepare("UPDATE castings SET status = ?, updated_at = ? WHERE id = ? AND org_id = ? AND status = ? AND job_id IS NULL RETURNING id").bind(to, Date.now(), id, member.org.id, casting.status),
    loggedIfChanged(member, to === "open" ? "Opened a casting" : "Closed a casting", casting.title, id),
  ]);
  if (!changed.results.length) throw changedMeanwhile();
}

/** Makes one enquiry from everyone chosen, and closes the casting. The WHERE lets only one of two requests at once through. */
export async function bookChosen(member: Member, id: string) {
  const casting = await getCasting(member.org.id, id);
  const orgId = member.org.id;
  const chosen = await env.DB.prepare("SELECT count(*) AS n FROM casting_people WHERE casting_id = ? AND org_id = ? AND stage = 'chosen'").bind(id, orgId).first<{ n: number }>();
  if (casting.job_id) throw new Refuse(409, "This casting is already a booking.");
  if (!canBook(casting.status, false, chosen?.n ?? 0)) throw new Refuse(409, casting.status === "draft" ? "Open the casting first." : "Choose at least one person first.");
  const jobId = newId();
  const now = Date.now();
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO jobs (id, org_id, client_id, title, status, starts_on, ends_on, created_at, updated_at)
      SELECT ?1, c.org_id, c.client_id, c.title, 'enquiry', c.shoot_from, coalesce(c.shoot_to, c.shoot_from), ?2, ?2 FROM castings c
      WHERE c.id = ?3 AND c.org_id = ?4 AND c.job_id IS NULL AND c.status <> 'draft' AND EXISTS (SELECT 1 FROM casting_people p WHERE p.casting_id = c.id AND p.stage = 'chosen') RETURNING id`,
    ).bind(jobId, now, id, orgId),
    loggedIfChanged(member, "Made a booking from a casting", casting.title, jobId),
    // One person can be chosen for two roles, but is on the booking once.
    env.DB.prepare("INSERT INTO job_models (job_id, model_id, org_id) SELECT DISTINCT j.id, p.model_id, j.org_id FROM jobs j JOIN casting_people p ON p.casting_id = ? AND p.org_id = j.org_id AND p.stage = 'chosen' WHERE j.id = ? AND j.org_id = ?").bind(id, jobId, orgId),
    env.DB.prepare("UPDATE castings SET job_id = ?1, status = 'closed', updated_at = ?2 WHERE id = ?3 AND org_id = ?4 AND job_id IS NULL AND EXISTS (SELECT 1 FROM jobs WHERE id = ?1)").bind(jobId, now, id, orgId),
  ]);
  if (!made.results.length) throw changedMeanwhile();
  return jobId;
}
