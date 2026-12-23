import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { day, type Input, items, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { getCasting } from "./castings";
import { canMove, makeTimes, readTime, stageNames, stages } from "./rules";
import { changedMeanwhile, loggedIfChanged, refuseFor } from "./save";
import type { Casting, Stage } from "./types";

const MOST_PEOPLE = 300;
const MOST_NOTES = 200;
const MOST_SLOTS = 200;

async function unfinished(orgId: string, id: string): Promise<Casting> {
  const casting = await getCasting(orgId, id);
  if (casting.status === "closed") throw new Refuse(409, casting.job_id ? "This casting is already a booking. Make changes on the booking." : "This casting is closed. Open it again first.");
  return casting;
}
async function room(table: "casting_people" | "casting_notes" | "casting_slots", castingId: string, adding: number, most: number, what: string) {
  const row = await env.DB.prepare(`SELECT count(*) AS n FROM ${table} WHERE casting_id = ?`).bind(castingId).first<{ n: number }>();
  if ((row?.n ?? 0) + adding > most) throw new Refuse(409, `A casting can have up to ${most} ${what}.`);
}
async function getPerson(orgId: string, castingId: string, id: unknown) {
  const person = typeof id === "string"
    ? await env.DB.prepare(
        `SELECT p.id, p.stage, m.name, r.name AS role, r.wanted, (SELECT count(*) FROM casting_people o WHERE o.role_id = p.role_id AND o.stage = 'chosen') AS chosen
        FROM casting_people p JOIN models m ON m.id = p.model_id JOIN casting_roles r ON r.id = p.role_id WHERE p.id = ? AND p.casting_id = ? AND p.org_id = ?`,
      ).bind(id, castingId, orgId).first<{ id: string; stage: Stage; name: string; role: string; wanted: number; chosen: number }>()
    : null;
  if (!person) throw new Refuse(404, "That person isn’t in this casting.");
  return person;
}

/** Puts models forward for a role. Anyone already there is left as they are. */
export async function putForward(member: Member, castingId: string, input: Input) {
  const orgId = member.org.id;
  const casting = await unfinished(orgId, castingId);
  const role = await env.DB.prepare("SELECT id, name FROM casting_roles WHERE id = ? AND casting_id = ? AND org_id = ?").bind(text(input.role_id, "The role", 100), castingId, orgId).first<{ id: string; name: string }>();
  if (!role) throw new Refuse(404, "That role doesn’t exist.");
  const models = [...new Set(items(input.model_ids, "models at a time", 50).map((id) => text(id, "The model", 100)))];
  if (!models.length) throw new Refuse(400, "Choose at least one model.");
  const list = JSON.stringify(models);
  const found = await env.DB.prepare("SELECT count(*) AS n FROM models WHERE org_id = ? AND status = 'active' AND id IN (SELECT value FROM json_each(?))").bind(orgId, list).first<{ n: number }>();
  if (found?.n !== models.length) throw new Refuse(404, "One of those models doesn’t exist or isn’t active.");
  await room("casting_people", castingId, models.length, MOST_PEOPLE, "people");
  const now = Date.now();
  const [added] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO casting_people (id, org_id, casting_id, role_id, model_id, created_at, updated_at)
      SELECT n.value ->> 'id', r.org_id, r.casting_id, r.id, m.id, ?1, ?1 FROM json_each(?2) n JOIN models m ON m.id = n.value ->> 'model' AND m.org_id = ?3 JOIN casting_roles r ON r.id = ?4 AND r.org_id = ?3
      WHERE (SELECT status FROM castings WHERE id = r.casting_id) <> 'closed' ON CONFLICT (role_id, model_id) DO NOTHING RETURNING id`,
    ).bind(now, JSON.stringify(models.map((model) => ({ id: newId(), model }))), orgId, role.id),
    loggedIfChanged(member, `Put models forward for ${role.name}`, casting.title, castingId),
  ]);
  return added.results.length;
}

export async function movePerson(member: Member, castingId: string, personId: string, input: Input) {
  const orgId = member.org.id;
  const to = oneOf(input.stage, stages, "The stage");
  const casting = await unfinished(orgId, castingId);
  const person = await getPerson(orgId, castingId, personId);
  if (!canMove(casting.status, person.stage, to)) throw new Refuse(409, casting.status === "draft" ? "Open the casting before you move people on." : `${person.name} can’t go from “${stageNames[person.stage]}” to “${stageNames[to]}”.`);
  if (to === "chosen" && person.chosen >= person.wanted) throw new Refuse(409, `Every place for ${person.role} is filled. Raise the number wanted, or move someone else first.`);
  const [moved] = await env.DB.batch([
    env.DB.prepare(
      `UPDATE casting_people SET stage = ?1, updated_at = ?2 WHERE id = ?3 AND casting_id = ?4 AND org_id = ?5 AND stage = ?6 AND (SELECT status FROM castings WHERE id = ?4) = ?7
      AND (?1 <> 'chosen' OR (SELECT count(*) FROM casting_people o WHERE o.role_id = casting_people.role_id AND o.stage = 'chosen') < (SELECT wanted FROM casting_roles r WHERE r.id = casting_people.role_id)) RETURNING id`,
    ).bind(to, Date.now(), personId, castingId, orgId, person.stage, casting.status),
    loggedIfChanged(member, `Moved ${person.name} to “${stageNames[to]}”`, casting.title, castingId),
  ]);
  if (!moved.results.length) throw changedMeanwhile();
}

export async function removePerson(member: Member, castingId: string, personId: string) {
  const casting = await unfinished(member.org.id, castingId);
  const person = await getPerson(member.org.id, castingId, personId);
  const [gone] = await env.DB.batch([
    env.DB.prepare("DELETE FROM casting_people WHERE id = ?1 AND casting_id = ?2 AND org_id = ?3 AND (SELECT status FROM castings WHERE id = ?2) <> 'closed' RETURNING id").bind(personId, castingId, member.org.id),
    loggedIfChanged(member, `Took ${person.name} off a casting`, casting.title, castingId),
  ]);
  if (!gone.results.length) throw changedMeanwhile();
}

/** One person's own score for someone put forward. Null takes it back. The history leaves these out, because opinions change often. */
export async function scorePerson(member: Member, castingId: string, personId: string, input: Input) {
  await unfinished(member.org.id, castingId);
  await getPerson(member.org.id, castingId, personId);
  const score = input.score === null ? null : whole(input.score, "The score", 1, 5);
  await (score === null
    ? env.DB.prepare("DELETE FROM casting_scores WHERE person_id = ? AND user_id = ? AND org_id = ?").bind(personId, member.user.id, member.org.id)
    : env.DB.prepare("INSERT INTO casting_scores (person_id, user_id, org_id, score, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (person_id, user_id) DO UPDATE SET score = excluded.score, updated_at = excluded.updated_at").bind(personId, member.user.id, member.org.id, score, Date.now())
  ).run();
}

export async function addNote(member: Member, castingId: string, input: Input) {
  await getCasting(member.org.id, castingId);
  const body = text(input.body, "The note", 2000);
  const person = input.person_id ? (await getPerson(member.org.id, castingId, input.person_id)).id : null;
  await room("casting_notes", castingId, 1, MOST_NOTES, "notes");
  const id = newId();
  await env.DB.prepare("INSERT INTO casting_notes (id, org_id, casting_id, person_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, castingId, person, member.user.id, body, Date.now()).run();
  return id;
}
/** People delete their own notes. Owners and managers can delete anyone's. */
export async function deleteNote({ org, user, role }: Member, castingId: string, noteId: string) {
  const note = await env.DB.prepare("SELECT user_id FROM casting_notes WHERE id = ? AND casting_id = ? AND org_id = ?").bind(noteId, castingId, org.id).first<{ user_id: string | null }>();
  if (!note) throw new Refuse(404, "That note doesn’t exist.");
  if (note.user_id !== user.id && !can(role, "manage")) throw new Refuse(403, "You can only delete your own notes.");
  await env.DB.prepare("DELETE FROM casting_notes WHERE id = ? AND org_id = ?").bind(noteId, org.id).run();
}

export async function addSlots(member: Member, castingId: string, input: Input) {
  const casting = await unfinished(member.org.id, castingId);
  const date = day(input.day, "The day");
  const starts = readTime(input.starts);
  if (starts === null) throw new Refuse(400, "The first time isn’t a time.");
  const times = makeTimes(starts, whole(input.length, "The length in minutes", 5, 480), whole(input.count, "How many appointments", 1, 50));
  if (!times) throw new Refuse(400, "Those appointments would run past midnight.");
  const place = text(input.place, "The place", 200, false);
  await room("casting_slots", castingId, times.length, MOST_SLOTS, "appointments");
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO casting_slots (id, org_id, casting_id, day, starts, ends, place, created_at)
      SELECT t.value ->> 'id', c.org_id, c.id, ?1, t.value ->> 'starts', t.value ->> 'ends', ?2, ?3 FROM castings c JOIN json_each(?4) t WHERE c.id = ?5 AND c.org_id = ?6`,
    ).bind(date, place, Date.now(), JSON.stringify(times.map((time) => ({ ...time, id: newId() }))), castingId, member.org.id),
    logged(member, "Added casting appointments", casting.title, castingId),
  ]).catch(refuseFor({ casting_times_overlap: "Those times overlap appointments this casting already has in the same place. Name another place, such as a second room, or pick other times." }));
}
async function getSlot(orgId: string, castingId: string, id: string) {
  const slot = await env.DB.prepare("SELECT id, person_id FROM casting_slots WHERE id = ? AND casting_id = ? AND org_id = ?").bind(id, castingId, orgId).first<{ id: string; person_id: string | null }>();
  if (!slot) throw new Refuse(404, "That appointment doesn’t exist.");
  return slot;
}
/** Gives an appointment to someone, or frees it. A taken one has to be freed first, so nobody is bumped by accident. */
export async function fillSlot(member: Member, castingId: string, slotId: string, input: Input) {
  const orgId = member.org.id;
  const casting = await unfinished(orgId, castingId);
  const slot = await getSlot(orgId, castingId, slotId);
  if (input.person_id === null) {
    await env.DB.prepare("UPDATE casting_slots SET person_id = NULL WHERE id = ? AND org_id = ? AND person_id IS ?").bind(slotId, orgId, slot.person_id).run();
    return;
  }
  if (casting.status !== "open") throw new Refuse(409, "Open the casting before you book people in.");
  const person = await getPerson(orgId, castingId, input.person_id);
  if (person.stage === "passed") throw new Refuse(409, `${person.name} has been passed on.`);
  const [filled] = await env.DB.batch([
    env.DB.prepare("UPDATE casting_slots SET person_id = ?1 WHERE id = ?2 AND org_id = ?3 AND person_id IS NULL AND EXISTS (SELECT 1 FROM casting_people p JOIN castings c ON c.id = p.casting_id WHERE p.id = ?1 AND p.casting_id = casting_slots.casting_id AND p.stage <> 'passed' AND c.status = 'open') RETURNING id").bind(person.id, slotId, orgId),
    loggedIfChanged(member, `Gave ${person.name} a casting appointment`, casting.title, castingId),
  ]).catch(refuseFor({ casting_model_busy: `${person.name} already has an appointment at that time.` }));
  if (!filled.results.length) throw new Refuse(409, "That appointment is already taken.");
}
/** Gives every free appointment to someone who has none yet, in order of time and name. People already passed on, or who said they can't come, are left out. */
export async function fillSlots(member: Member, castingId: string) {
  const orgId = member.org.id;
  const casting = await unfinished(orgId, castingId);
  if (casting.status !== "open") throw new Refuse(409, "Open the casting before you book people in.");
  // The update checks again, so an appointment taken meanwhile isn't given away twice.
  const [filled] = await env.DB.batch<{ id: string }>([
    env.DB.prepare(`
      WITH waiting AS (
        SELECT p.id, row_number() OVER (ORDER BY m.name, p.id) AS n FROM casting_people p JOIN models m ON m.id = p.model_id LEFT JOIN casting_invites i ON i.person_id = p.id
        WHERE p.casting_id = ?1 AND p.org_id = ?2 AND p.stage <> 'passed' AND coalesce(i.answer, '') <> 'no'
          AND p.id = (SELECT min(o.id) FROM casting_people o WHERE o.casting_id = p.casting_id AND o.model_id = p.model_id AND o.stage <> 'passed')
          AND NOT EXISTS (SELECT 1 FROM casting_slots s JOIN casting_people o ON o.id = s.person_id WHERE s.casting_id = p.casting_id AND o.model_id = p.model_id)),
      free AS (SELECT id, row_number() OVER (ORDER BY day, starts, place, id) AS n FROM casting_slots WHERE casting_id = ?1 AND org_id = ?2 AND person_id IS NULL)
      UPDATE casting_slots SET person_id = (SELECT w.id FROM free f JOIN waiting w ON w.n = f.n WHERE f.id = casting_slots.id)
      WHERE casting_id = ?1 AND org_id = ?2 AND person_id IS NULL AND id IN (SELECT f.id FROM free f JOIN waiting w ON w.n = f.n) RETURNING id`).bind(castingId, orgId),
    loggedIfChanged(member, "Filled the casting appointments", casting.title, castingId),
  ]).catch(refuseFor({ casting_model_busy: "One of these models already has an appointment at that time for another casting. Give out the times one by one." }));
  return filled.results.length;
}
export async function deleteSlot(member: Member, castingId: string, slotId: string) {
  await unfinished(member.org.id, castingId);
  await getSlot(member.org.id, castingId, slotId);
  await env.DB.prepare("DELETE FROM casting_slots WHERE id = ? AND org_id = ?").bind(slotId, member.org.id).run();
}
