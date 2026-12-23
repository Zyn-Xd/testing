import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { day, type Input, text } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";
import { getCasting } from "./castings";

/** A role anyone can apply for on the website. `applied` is how many have. */
export type Call = { role_id: string; title_en: string; title_fr: string; words_en: string; words_fr: string; closes_on: string };
export type OpenCall = Call & { location: string; shoot_from: string | null; shoot_to: string | null };

export const callsOf = async (orgId: string, castingId: string) =>
  (await env.DB.prepare("SELECT l.role_id, l.title_en, l.title_fr, l.words_en, l.words_fr, l.closes_on, (SELECT count(*) FROM applications a WHERE a.role_id = l.role_id AND a.org_id = l.org_id) AS applied FROM casting_calls l WHERE l.org_id = ? AND l.casting_id = ?")
    .bind(orgId, castingId).all<Call & { applied: number }>()).results;

/** The calls visitors can see now: the casting is open and the last day hasn't passed. Give a role to look for just that one. */
export const openCalls = async (orgId: string, today: string, role = "") =>
  (await env.DB.prepare(
    `SELECT l.role_id, l.title_en, l.title_fr, l.words_en, l.words_fr, l.closes_on, c.location, c.shoot_from, c.shoot_to FROM casting_calls l JOIN castings c ON c.id = l.casting_id AND c.org_id = l.org_id
     WHERE l.org_id = ?1 AND l.closes_on >= ?2 AND c.status = 'open' AND (?3 = '' OR l.role_id = ?3) ORDER BY l.closes_on, l.created_at LIMIT 50`,
  ).bind(orgId, today, role).all<OpenCall>()).results;

export async function saveCall(member: Member, castingId: string, roleId: string, input: Input) {
  const { org } = member;
  const casting = await getCasting(org.id, castingId);
  if (casting.status === "closed") throw new Refuse(409, "This casting is closed. Open it again first.");
  if (!(await env.DB.prepare("SELECT 1 AS found FROM casting_roles WHERE id = ? AND casting_id = ? AND org_id = ?").bind(roleId, castingId, org.id).first())) throw new Refuse(404, "That role doesn’t exist.");
  const closes = day(input.closes_on, "The last day to apply") as string;
  if (closes < todayIn(org.timezone)) throw new Refuse(400, "The last day to apply has passed.");
  const words = [text(input.title_en, "The title", 120), text(input.title_fr, "The French title", 120, false), text(input.words_en, "The description", 2000), text(input.words_fr, "The French description", 2000, false)];
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO casting_calls (role_id, org_id, casting_id, title_en, title_fr, words_en, words_fr, closes_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (role_id) DO UPDATE SET title_en = excluded.title_en, title_fr = excluded.title_fr, words_en = excluded.words_en, words_fr = excluded.words_fr, closes_on = excluded.closes_on`,
    ).bind(roleId, org.id, castingId, ...words, closes, Date.now()),
    logged(member, "Put a casting call on the website", casting.title, castingId),
  ]);
}
export async function removeCall(member: Member, castingId: string, roleId: string) {
  const casting = await getCasting(member.org.id, castingId);
  const values = [roleId, castingId, member.org.id];
  if (!(await env.DB.prepare("SELECT 1 AS found FROM casting_calls WHERE role_id = ? AND casting_id = ? AND org_id = ?").bind(...values).first())) throw new Refuse(404, "That role isn’t on the website.");
  await env.DB.batch([env.DB.prepare("DELETE FROM casting_calls WHERE role_id = ? AND casting_id = ? AND org_id = ?").bind(...values), logged(member, "Took a casting call off the website", casting.title, castingId)]);
}
