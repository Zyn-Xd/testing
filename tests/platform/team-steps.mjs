// Steps the team tests share.
import { randomBytes } from "node:crypto";
import { visitor } from "./helper.mjs";

export const password = "a long test password";
export const newEmail = () => `t-${randomBytes(5).toString("hex")}@example.com`;

/** Invites a new person to a workspace and has them join with a new account. */
export async function addPerson(owner, role, name = `Test ${role}`) {
  const email = newEmail();
  const invite = await owner.call("POST", owner.api("team/invites"), { email, role, days: 7 });
  if (invite.status !== 201) throw new Error(`Invite failed: ${JSON.stringify(invite.data)}`);
  const call = visitor();
  const joined = await call("POST", `/api${invite.data.path}/join`, { name, email, password });
  if (joined.status !== 201) throw new Error(`Joining failed: ${JSON.stringify(joined.data)}`);
  const { people } = (await owner.call("GET", owner.api("team/members"))).data;
  return { id: people.find((p) => p.email === email).id, email, name, call, link: invite.data.path };
}
export const people = async (who, owner) => (await who.call("GET", owner.api("team/members"))).data.people;
export const myId = async (owner) => (await people(owner, owner)).find((p) => p.email === owner.email).id;
