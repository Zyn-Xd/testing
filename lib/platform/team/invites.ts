import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { email, type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { roleNames } from "../permissions";
import { hashPassword, hashToken, newId, newToken } from "../secrets";
import type { Member, Org, Role, User } from "../types";
import { notify } from "./notify";
import { newPassword } from "./password";
import { MOST_PEOPLE } from "./people";
import { mayGive, roles } from "./rules";
import { mustHaveChanged, save } from "./save";
import { OPEN_INVITE } from "./sql";

export const MOST_INVITES = 20;
const GONE = "This invite has been used, cancelled or has ended. Ask for a new one.";
const roleWord = (role: Role) => roleNames[role].toLowerCase();

export type InviteRow = { id: string; email: string; role: Role; created_at: number; expires_at: number; by_name: string };
export const listInvites = async (orgId: string) =>
  (await env.DB.prepare(`SELECT i.id, i.email, i.role, i.created_at, i.expires_at, u.name AS by_name FROM team_invites i JOIN users u ON u.id = i.created_by WHERE i.org_id = ? AND ${OPEN_INVITE} ORDER BY i.created_at DESC LIMIT ?`).bind(orgId, MOST_INVITES).all<InviteRow>()).results;

/** Makes an invite and answers with its link. The link can't be shown again, because only its hash is kept. */
export async function makeInvite(member: Member, input: Input) {
  const address = email(input.email);
  const role = oneOf(input.role, roles, "The role");
  const days = whole(input.days, "The number of days", 1, 30);
  if (!mayGive(member.role, role)) throw new Refuse(403, "Only an owner can invite another owner.");
  const { org, user } = member;
  const now = await env.DB.prepare(
    `SELECT (SELECT count(*) FROM team_invites i WHERE i.org_id = ?1 AND ${OPEN_INVITE}) AS open, EXISTS (SELECT 1 FROM team_invites i WHERE i.org_id = ?1 AND i.email = ?2 AND ${OPEN_INVITE}) AS asked, EXISTS (SELECT 1 FROM members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ?1 AND u.email = ?2) AS here`,
  ).bind(org.id, address).first<{ open: number; asked: number; here: number }>();
  if (now?.here) throw new Refuse(409, "That person is already in this workspace.");
  if (now?.asked) throw new Refuse(409, "That address already has an open invite. Cancel it to make a new one.");
  if (now && now.open >= MOST_INVITES) throw new Refuse(409, `You can have up to ${MOST_INVITES} open invites. Cancel one first.`);
  const token = newToken();
  const id = newId();
  await save([
    env.DB.prepare(
      `INSERT INTO team_invites (id, org_id, email, role, hash, created_by, created_at, expires_at) SELECT ?3, ?1, ?2, ?4, ?5, ?6, ?7, ?8
       WHERE (SELECT count(*) FROM team_invites i WHERE i.org_id = ?1 AND ${OPEN_INVITE}) < ?9 AND NOT EXISTS (SELECT 1 FROM team_invites i WHERE i.org_id = ?1 AND i.email = ?2 AND ${OPEN_INVITE})`,
    ).bind(org.id, address, id, role, await hashToken(token), user.id, Date.now(), Date.now() + days * 86_400_000, MOST_INVITES),
    mustHaveChanged(),
    logged(member, `invited a ${roleWord(role)}`, address, id),
  ]);
  return { id, path: `/s/team/${token}` };
}

/** A new link for an open invite, for when the first one was lost. The old link stops working, and the new one lasts as long as the first did. */
export async function renewInvite(member: Member, id: string) {
  const invite = await env.DB.prepare(`SELECT i.email, i.role FROM team_invites i WHERE i.id = ? AND i.org_id = ? AND ${OPEN_INVITE}`).bind(id, member.org.id).first<{ email: string; role: Role }>();
  if (!invite) throw new Refuse(404, "That invite isn’t open any more.");
  if (!mayGive(member.role, invite.role)) throw new Refuse(403, "Only an owner can change that invite.");
  const token = newToken();
  await save([
    env.DB.prepare(`UPDATE team_invites AS i SET hash = ?1, expires_at = ?2 + expires_at - created_at, created_at = ?2 WHERE i.id = ?3 AND i.org_id = ?4 AND ${OPEN_INVITE}`).bind(await hashToken(token), Date.now(), id, member.org.id),
    mustHaveChanged(),
    logged(member, "made a new link for the invite", invite.email, id),
  ]);
  return { email: invite.email, path: `/s/team/${token}` };
}

export async function cancelInvite(member: Member, id: string) {
  const invite = await env.DB.prepare(`SELECT i.email, i.role FROM team_invites i WHERE i.id = ? AND i.org_id = ? AND ${OPEN_INVITE}`).bind(id, member.org.id).first<{ email: string; role: Role }>();
  if (!invite) throw new Refuse(404, "That invite isn’t open any more.");
  if (!mayGive(member.role, invite.role)) throw new Refuse(403, "Only an owner can cancel that invite.");
  await save([
    env.DB.prepare(`UPDATE team_invites AS i SET cancelled_at = ? WHERE i.id = ? AND i.org_id = ? AND ${OPEN_INVITE}`).bind(Date.now(), id, member.org.id),
    mustHaveChanged(),
    logged(member, "cancelled an invite", invite.email, id),
  ]);
}

type Found = { id: string; email: string; role: Role; expires_at: number; org: Org };
/** The open invite behind a link, or null. */
export async function findInvite(token: string): Promise<Found | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const row = await env.DB.prepare(
    `SELECT i.id, i.email, i.role, i.expires_at, o.id AS org_id, o.handle, o.name, o.kind, o.currency, o.timezone FROM team_invites i JOIN orgs o ON o.id = i.org_id WHERE i.hash = ? AND ${OPEN_INVITE}`,
  ).bind(await hashToken(token)).first<Omit<Found, "org"> & Omit<Org, "id"> & { org_id: string }>();
  if (!row) return null;
  const { id, email: address, role, expires_at, org_id, ...org } = row;
  return { id, email: address, role, expires_at, org: { id: org_id, ...org } };
}
export async function openInvite(token: string) {
  const invite = await findInvite(token);
  if (!invite) throw new Refuse(404, GONE);
  return invite;
}

/** Uses up the invite and adds the person, together. */
const joining = (invite: Found, user: User) => {
  const now = Date.now();
  return [
    env.DB.prepare(
      `UPDATE team_invites AS i SET used_at = ?1, used_by = ?2 WHERE i.id = ?3 AND i.email = ?4 AND ${OPEN_INVITE} AND (SELECT count(*) FROM members p WHERE p.org_id = i.org_id) < ?5`,
    ).bind(now, user.id, invite.id, user.email, MOST_PEOPLE),
    mustHaveChanged(),
    env.DB.prepare("INSERT INTO members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)").bind(invite.org.id, user.id, invite.role, now),
    logged({ user, org: invite.org, role: invite.role }, `joined as a ${roleWord(invite.role)}`, user.name, user.id),
    notify(invite.org.id, { kind: "joins", to: "manage", except: user.id, text: `${user.name} joined as a ${roleWord(invite.role)}.`, path: "team" }),
  ];
};
const FULL = `This invite can’t be used. It may have just ended, or the workspace may already have ${MOST_PEOPLE} people.`;

export async function acceptInvite(token: string, user: User) {
  const invite = await openInvite(token);
  if (invite.email !== user.email) throw new Refuse(403, "This invite is for a different email address. Sign in with the address it was made for.");
  if (await env.DB.prepare("SELECT 1 AS here FROM members WHERE org_id = ? AND user_id = ?").bind(invite.org.id, user.id).first()) throw new Refuse(409, "You’re already in this workspace.");
  await save(joining(invite, user), FULL);
  return invite.org.handle;
}

/** Makes an account just to join a workspace, without starting one of their own. */
export async function joinByInvite(token: string, input: Input) {
  const invite = await openInvite(token);
  const user: User = { id: newId(), name: text(input.name, "Your name", 80), email: email(input.email) };
  const password = newPassword(input.password);
  if (invite.email !== user.email) throw new Refuse(403, "This invite is for a different email address. Use the address it was made for.");
  if (await env.DB.prepare("SELECT 1 AS taken FROM users WHERE email = ?").bind(user.email).first()) throw new Refuse(409, "That email already has an account. Sign in below instead.");
  await save([
    env.DB.prepare("INSERT INTO users (id, email, name, password, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING").bind(user.id, user.email, user.name, await hashPassword(password), Date.now()),
    mustHaveChanged(),
    ...joining(invite, user),
  ], FULL);
  return { userId: user.id, handle: invite.org.handle };
}
