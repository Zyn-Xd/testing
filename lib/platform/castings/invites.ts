import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, items } from "../input";
import type { Member } from "../types";
import { getCasting } from "./castings";
import { loggedIfChanged } from "./save";

/** Puts the casting on the own page of everyone named, unless they were asked already or have been passed on. */
export async function inviteToCasting(member: Member, castingId: string, input: Input) {
  const casting = await getCasting(member.org.id, castingId);
  if (casting.status !== "open") throw new Refuse(409, "Open the casting before you invite people.");
  const people = JSON.stringify(items(input.people, "people at a time", 300).filter((id) => typeof id === "string"));
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO casting_invites (person_id, org_id, invited_at) SELECT p.id, p.org_id, ?1 FROM casting_people p JOIN castings c ON c.id = p.casting_id
       WHERE p.casting_id = ?2 AND p.org_id = ?3 AND p.stage <> 'passed' AND c.status = 'open' AND p.id IN (SELECT value FROM json_each(?4)) ON CONFLICT (person_id) DO NOTHING RETURNING person_id`,
    ).bind(Date.now(), castingId, member.org.id, people),
    loggedIfChanged(member, "Invited models to a casting", casting.title, castingId),
  ]);
  if (!made.results.length) throw new Refuse(409, "They have been invited already, or have been passed on.");
  return made.results.length;
}
