import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { email, type Input, oneOf, text } from "../input";
import { isToken } from "../links";
import { logged } from "../orgs";
import { hashPassword, hashToken, newId, newToken } from "../secrets";
import { notify } from "../team/notify";
import { newPassword } from "../team/password";
import { mustHaveChanged, save } from "../team/save";
import type { Member, User } from "../types";
import { type Who, whos } from "./who";

/* Giving a model, or a young model's parent, an account of their own. It opens /me and nothing in the studio. */

const DAYS = 14;
const MOST = 4;
/** An invite works until its last day, while the person who made it could still make one and the model hasn't left. */
const OPEN = "i.expires_at > unixepoch() * 1000 AND EXISTS (SELECT 1 FROM members b WHERE b.org_id = i.org_id AND b.user_id = i.created_by AND b.role <> 'viewer') AND EXISTS (SELECT 1 FROM models m WHERE m.id = i.model_id AND m.status <> 'archived')";
const GONE = "This invite has been used, cancelled or has ended. Ask your agency for a new one.";
const forWhom = (who: Who, name: string) => (who === "guardian" ? `${name}’s parent or guardian` : name);

export type Account = { user_id: string; name: string; email: string; who: Who; created_at: number; seen_at: number | null };
export type Invite = { id: string; email: string; who: Who; expires_at: number };
export async function listAccounts(orgId: string, modelId: string) {
  const [accounts, invites] = await Promise.all([
    env.DB.prepare("SELECT a.user_id, u.name, u.email, a.who, a.created_at, a.seen_at FROM model_accounts a JOIN users u ON u.id = a.user_id WHERE a.org_id = ? AND a.model_id = ? ORDER BY a.created_at").bind(orgId, modelId).all<Account>(),
    env.DB.prepare(`SELECT i.id, i.email, i.who, i.expires_at FROM model_invites i WHERE i.org_id = ? AND i.model_id = ? AND ${OPEN} ORDER BY i.created_at`).bind(orgId, modelId).all<Invite>(),
  ]);
  return { accounts: accounts.results, invites: invites.results };
}

/** Makes an invite and answers with its link, which can't be shown again. Inviting the same address again replaces the first link. */
export async function inviteModel(member: Member, modelId: string, input: Input) {
  const { org, user } = member;
  const model = await getCore("models", org.id, modelId);
  if (model.status === "archived") throw new Refuse(409, "This model is archived.");
  const address = email(input.email);
  const who = oneOf(input.who, whos, "Who it’s for");
  const { accounts, invites } = await listAccounts(org.id, model.id);
  if (accounts.some((a) => a.email === address)) throw new Refuse(409, "That address already has an account for this model.");
  if (accounts.length + invites.filter((i) => i.email !== address).length >= MOST) throw new Refuse(409, `A model can have up to ${MOST} accounts and invites. Remove one first.`);
  const token = newToken();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM model_invites WHERE org_id = ?1 AND model_id = ?2 AND (email = ?3 OR expires_at < ?4)").bind(org.id, model.id, address, now),
    env.DB.prepare("INSERT INTO model_invites (id, org_id, model_id, email, who, hash, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(newId(), org.id, model.id, address, who, await hashToken(token), user.id, now, now + DAYS * 86_400_000),
    logged(member, who === "guardian" ? "invited a parent or guardian to an account for" : "invited to an account", model.name, model.id),
  ]);
  return `/s/me/${token}`;
}

export async function cancelModelInvite(member: Member, modelId: string, id: string) {
  const model = await getCore("models", member.org.id, modelId);
  await save([
    env.DB.prepare("DELETE FROM model_invites WHERE id = ? AND model_id = ? AND org_id = ?").bind(id, model.id, member.org.id),
    mustHaveChanged(),
    logged(member, "cancelled an account invite for", model.name, model.id),
  ], "That invite is already gone.");
}

/** Closes someone's way in. Their account itself is theirs, so it stays. */
export async function closeAccount(member: Member, modelId: string, userId: string) {
  const model = await getCore("models", member.org.id, modelId);
  await save([
    env.DB.prepare("DELETE FROM model_accounts WHERE user_id = ? AND model_id = ? AND org_id = ?").bind(userId, model.id, member.org.id),
    mustHaveChanged(),
    logged(member, "closed an account for", model.name, model.id),
  ], "That account is already closed.");
}

type Found = { id: string; org_id: string; org: string; timezone: string; model_id: string; model: string; email: string; who: Who; expires_at: number };
export async function findModelInvite(token: string) {
  if (!isToken(token)) return null;
  return env.DB.prepare(`SELECT i.id, i.org_id, o.name AS org, o.timezone, i.model_id, m.name AS model, i.email, i.who, i.expires_at FROM model_invites i JOIN orgs o ON o.id = i.org_id JOIN models m ON m.id = i.model_id WHERE i.hash = ? AND ${OPEN}`).bind(await hashToken(token)).first<Found>();
}
async function openInvite(token: string, address: string) {
  const invite = await findModelInvite(token);
  if (!invite) throw new Refuse(404, GONE);
  if (invite.email !== address) throw new Refuse(403, "This invite is for a different email address. Use the address it was made for.");
  return invite;
}
/** Uses up the invite and opens the account, together. */
const opening = (invite: Found, user: User) => [
  env.DB.prepare("DELETE FROM model_invites WHERE id = ? AND email = ?").bind(invite.id, user.email),
  mustHaveChanged(),
  env.DB.prepare("INSERT INTO model_accounts (org_id, model_id, user_id, who, created_at, invited_as) VALUES (?, ?, ?, ?, ?, ?)").bind(invite.org_id, invite.model_id, user.id, invite.who, Date.now(), invite.email),
  env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, ?, 'opened an account for', ?, ?, ?)").bind(newId(), invite.org_id, user.id, invite.model, invite.model_id, Date.now()),
  notify(invite.org_id, { to: "write", text: `${forWhom(invite.who, invite.model)} opened their account.`, path: `models/${invite.model_id}` }),
];

export async function acceptModelInvite(token: string, user: User) {
  const invite = await openInvite(token, user.email);
  if (await env.DB.prepare("SELECT 1 AS here FROM model_accounts WHERE model_id = ? AND user_id = ?").bind(invite.model_id, user.id).first()) throw new Refuse(409, "You already have this account.");
  await save(opening(invite, user), GONE);
  return invite.model_id;
}

/** Makes someone an account without a workspace. */
export async function joinAsModel(token: string, input: Input) {
  const user: User = { id: newId(), name: text(input.name, "Your name", 80), email: email(input.email) };
  const password = newPassword(input.password);
  const invite = await openInvite(token, user.email);
  if (await env.DB.prepare("SELECT 1 AS taken FROM users WHERE email = ?").bind(user.email).first()) throw new Refuse(409, "That email already has an account. Sign in below instead.");
  await save([
    env.DB.prepare("INSERT INTO users (id, email, name, password, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING").bind(user.id, user.email, user.name, await hashPassword(password), Date.now()),
    mustHaveChanged(),
    ...opening(invite, user),
  ], GONE);
  return { userId: user.id, model: invite.model_id };
}
