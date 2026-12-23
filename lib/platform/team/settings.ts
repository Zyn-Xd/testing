import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, oneOf, text } from "../input";
import { checkHandle, handleTaken, logged } from "../orgs";
import type { Member } from "../types";
import { currencies } from "./currencies";
import { mustHaveChanged, save } from "./save";
import { isTimezone } from "./time";

export async function saveSettings(member: Member, input: Input) {
  const name = text(input.name, "The workspace name", 80);
  const currency = oneOf(input.currency, currencies, "The currency");
  if (!isTimezone(input.timezone)) throw new Refuse(400, "The timezone isn’t one of the choices.");
  await env.DB.batch([
    env.DB.prepare("UPDATE orgs SET name = ?, currency = ?, timezone = ? WHERE id = ?").bind(name, currency, input.timezone, member.org.id),
    logged(member, "changed the workspace settings", name),
  ]);
}

// Parts of /api/studio that aren't workspaces.
const routes = new Set(["account", "leave", "workspaces"]);

export async function changeHandle(member: Member, value: unknown) {
  const handle = checkHandle(value);
  if (handle === member.org.handle) throw new Refuse(409, "That’s already the address.");
  if (routes.has(handle) || (await handleTaken(handle))) throw new Refuse(409, "That address is taken.");
  await save([
    env.DB.prepare("UPDATE orgs SET handle = ?1 WHERE id = ?2 AND NOT EXISTS (SELECT 1 FROM orgs WHERE handle = ?1)").bind(handle, member.org.id),
    mustHaveChanged(),
    logged(member, "changed the web address", `${member.org.handle} to ${handle}`),
  ], "That address is taken.");
  return handle;
}

/** Everything in the workspace goes with it. The password is checked before this. */
export async function deleteWorkspace({ org, user }: Member) {
  await save([
    env.DB.prepare("DELETE FROM orgs WHERE id = ?1 AND EXISTS (SELECT 1 FROM members WHERE org_id = ?1 AND user_id = ?2 AND role = 'owner')").bind(org.id, user.id),
    mustHaveChanged(),
  ]);
}
