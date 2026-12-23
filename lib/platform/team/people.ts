import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { logged } from "../orgs";
import { roleNames } from "../permissions";
import type { Member, Role } from "../types";
import { notify } from "./notify";
import { type Person, whyNotChange, whyNotHandOver, whyNotRemove } from "./rules";
import { mustHaveChanged, save } from "./save";
import { CHANGE_ROLE, HAND_OVER, REMOVE_PERSON } from "./sql";

export const MOST_PEOPLE = 200;
export type PersonRow = Person & { name: string; email: string; created_at: number };

export const listPeople = async (orgId: string) =>
  (await env.DB.prepare("SELECT u.id, u.name, u.email, m.role, m.created_at FROM members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? ORDER BY u.name, u.id LIMIT ?").bind(orgId, MOST_PEOPLE).all<PersonRow>()).results;

async function findPerson(orgId: string, id: unknown) {
  const row = typeof id === "string"
    ? await env.DB.prepare("SELECT u.id, u.name, u.email, m.role, m.created_at, (SELECT count(*) FROM members o WHERE o.org_id = m.org_id AND o.role = 'owner') AS owners FROM members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? AND m.user_id = ?").bind(orgId, id).first<PersonRow & { owners: number }>()
    : null;
  if (!row) throw new Refuse(404, "That person isn’t in this workspace.");
  return row;
}
const actorOf = ({ user, role }: Member): Person => ({ id: user.id, role });
function allow(problem: string | null) {
  if (problem) throw new Refuse(409, problem);
}

export async function changeRole(member: Member, id: string, to: Role) {
  const person = await findPerson(member.org.id, id);
  allow(whyNotChange(actorOf(member), person, to, person.owners));
  await save([
    env.DB.prepare(CHANGE_ROLE).bind(member.org.id, person.id, person.role, member.user.id, member.role, to),
    mustHaveChanged(),
    logged(member, `changed a role to ${roleNames[to].toLowerCase()}`, person.name, person.id),
    notify(member.org.id, { to: [person.id], except: member.user.id, text: `Your role is now ${roleNames[to].toLowerCase()}.`, path: "team" }),
  ]);
}

/** Removes someone, or lets you leave when the id is your own. */
export async function removePerson(member: Member, id: string) {
  const person = await findPerson(member.org.id, id);
  allow(whyNotRemove(actorOf(member), person, person.owners));
  await save([
    env.DB.prepare(REMOVE_PERSON).bind(member.org.id, person.id, person.role, member.user.id, member.role),
    mustHaveChanged(),
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ? AND user_id = ?").bind(member.org.id, person.id),
    logged(member, person.id === member.user.id ? "left the workspace" : "removed someone from the team", person.name, person.id),
  ]);
}

export async function handOver(member: Member, id: unknown) {
  const person = await findPerson(member.org.id, id);
  allow(whyNotHandOver(actorOf(member), person));
  await save([
    env.DB.prepare(HAND_OVER).bind(member.org.id, person.id, member.user.id),
    mustHaveChanged(),
    logged(member, "handed over the workspace", person.name, person.id),
    notify(member.org.id, { to: [person.id], text: `${member.user.name} made you the owner of ${member.org.name}.`, path: "team" }),
  ]);
}
