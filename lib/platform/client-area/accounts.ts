import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { needClient } from "../clients/queries";
import { email, type Input, text } from "../input";
import { isToken } from "../links";
import { logged } from "../orgs";
import { can } from "../permissions";
import { hashPassword, hashToken, newId, newToken } from "../secrets";
import { notify } from "../team/notify";
import { newPassword } from "../team/password";
import { mustHaveChanged, save } from "../team/save";
import type { Member, User } from "../types";

/* Giving people at a client an account of their own. It opens /client and nothing in the studio. */

const DAYS = 14;
const MOST = 12;
/** An invite works until its last day, while the person who made it could still make one and the client hasn't been archived. */
const OPEN = "i.expires_at > unixepoch() * 1000 AND EXISTS (SELECT 1 FROM members b WHERE b.org_id = i.org_id AND b.user_id = i.created_by AND b.role <> 'viewer') AND EXISTS (SELECT 1 FROM clients c WHERE c.id = i.client_id AND c.status <> 'archived')";
const GONE = "This invite has been used, cancelled or has ended. Ask the agency for a new one.";

export type ClientAccount = { user_id: string; name: string; email: string; money: 0 | 1; seen_at: number | null };
export type ClientInvite = { id: string; email: string; money: 0 | 1; expires_at: number };
export async function listClientAccounts(orgId: string, clientId: string) {
  const [accounts, invites] = await Promise.all([
    env.DB.prepare("SELECT a.user_id, u.name, u.email, a.money, a.seen_at FROM client_accounts a JOIN users u ON u.id = a.user_id WHERE a.org_id = ? AND a.client_id = ? ORDER BY u.name, a.created_at").bind(orgId, clientId).all<ClientAccount>(),
    env.DB.prepare(`SELECT i.id, i.email, i.money, i.expires_at FROM client_invites i WHERE i.org_id = ? AND i.client_id = ? AND ${OPEN} ORDER BY i.created_at`).bind(orgId, clientId).all<ClientInvite>(),
  ]);
  return { accounts: accounts.results, invites: invites.results };
}

/** Only someone who sees money here can let a client's person see it. */
function readMoneyChoice(member: Member, value: unknown) {
  const on = value === "on" || value === true;
  if (on && !can(member.role, "money")) throw new Refuse(403, "Your role doesn’t allow showing quotes and invoices.");
  return on ? 1 : 0;
}

/** Makes an invite and answers with its link, which can't be shown again. Inviting the same address again replaces the first link. */
export async function inviteClient(member: Member, clientId: string, input: Input) {
  const { org, user } = member;
  const client = await needClient(org.id, clientId);
  if (client.status === "archived") throw new Refuse(409, "This client is archived.");
  const address = email(input.email);
  const money = readMoneyChoice(member, input.money);
  const { accounts, invites } = await listClientAccounts(org.id, client.id);
  if (accounts.some((a) => a.email === address)) throw new Refuse(409, "That address already has an account for this client.");
  if (accounts.length + invites.filter((i) => i.email !== address).length >= MOST) throw new Refuse(409, `A client can have up to ${MOST} accounts and invites. Remove one first.`);
  const token = newToken();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM client_invites WHERE org_id = ?1 AND client_id = ?2 AND (email = ?3 OR expires_at < ?4)").bind(org.id, client.id, address, now),
    env.DB.prepare("INSERT INTO client_invites (id, org_id, client_id, email, money, hash, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(newId(), org.id, client.id, address, money, await hashToken(token), user.id, now, now + DAYS * 86_400_000),
    logged(member, "invited someone to an account for", client.name, client.id),
  ]);
  return `/s/client/${token}`;
}

export async function cancelClientInvite(member: Member, clientId: string, id: string) {
  const client = await needClient(member.org.id, clientId);
  await save([
    env.DB.prepare("DELETE FROM client_invites WHERE id = ? AND client_id = ? AND org_id = ?").bind(id, client.id, member.org.id),
    mustHaveChanged(),
    logged(member, "cancelled an account invite for", client.name, client.id),
  ], "That invite is already gone.");
}

/** Shows someone quotes and invoices, or stops. */
export async function changeClientAccount(member: Member, clientId: string, userId: string, input: Input) {
  const client = await needClient(member.org.id, clientId);
  if (!can(member.role, "money")) throw new Refuse(403, "Your role doesn’t allow changing who sees quotes and invoices.");
  const money = readMoneyChoice(member, input.money);
  await save([
    env.DB.prepare("UPDATE client_accounts SET money = ? WHERE user_id = ? AND client_id = ? AND org_id = ?").bind(money, userId, client.id, member.org.id),
    mustHaveChanged(),
    logged(member, money ? "let someone see quotes and invoices for" : "stopped someone seeing quotes and invoices for", client.name, client.id),
  ], "That account is closed.");
}

/** Closes someone's way in. Their account itself is theirs, so it stays, and so do answers they gave. */
export async function closeClientAccount(member: Member, clientId: string, userId: string) {
  const client = await needClient(member.org.id, clientId);
  await save([
    env.DB.prepare("DELETE FROM client_accounts WHERE user_id = ? AND client_id = ? AND org_id = ?").bind(userId, client.id, member.org.id),
    mustHaveChanged(),
    logged(member, "closed an account for", client.name, client.id),
  ], "That account is already closed.");
}

type Found = { id: string; org_id: string; org: string; timezone: string; client_id: string; client: string; email: string; money: 0 | 1; expires_at: number };
export async function findClientInvite(token: string) {
  if (!isToken(token)) return null;
  return env.DB.prepare(`SELECT i.id, i.org_id, o.name AS org, o.timezone, i.client_id, c.name AS client, i.email, i.money, i.expires_at FROM client_invites i JOIN orgs o ON o.id = i.org_id JOIN clients c ON c.id = i.client_id WHERE i.hash = ? AND ${OPEN}`).bind(await hashToken(token)).first<Found>();
}
async function openInvite(token: string, address: string) {
  const invite = await findClientInvite(token);
  if (!invite) throw new Refuse(404, GONE);
  if (invite.email !== address) throw new Refuse(403, "This invite is for a different email address. Use the address it was made for.");
  return invite;
}
/** Uses up the invite and opens the account, together. */
const opening = (invite: Found, user: User) => [
  env.DB.prepare("DELETE FROM client_invites WHERE id = ? AND email = ?").bind(invite.id, user.email),
  mustHaveChanged(),
  env.DB.prepare("INSERT INTO client_accounts (org_id, client_id, user_id, money, invited_as, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(invite.org_id, invite.client_id, user.id, invite.money, invite.email, Date.now()),
  env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, ?, 'opened an account for', ?, ?, ?)").bind(newId(), invite.org_id, user.id, invite.client, invite.client_id, Date.now()),
  notify(invite.org_id, { to: "write", text: `${user.name} at ${invite.client} opened their account.`, path: `clients/${invite.client_id}` }),
];

export async function acceptClientInvite(token: string, user: User) {
  const invite = await openInvite(token, user.email);
  if (await env.DB.prepare("SELECT 1 AS here FROM client_accounts WHERE client_id = ? AND user_id = ?").bind(invite.client_id, user.id).first()) throw new Refuse(409, "You already have this account.");
  await save(opening(invite, user), GONE);
  return invite.client_id;
}

/** Makes someone an account without a workspace. */
export async function joinAsClient(token: string, input: Input) {
  const user: User = { id: newId(), name: text(input.name, "Your name", 80), email: email(input.email) };
  const password = newPassword(input.password);
  const invite = await openInvite(token, user.email);
  if (await env.DB.prepare("SELECT 1 AS taken FROM users WHERE email = ?").bind(user.email).first()) throw new Refuse(409, "That email already has an account. Sign in below instead.");
  await save([
    env.DB.prepare("INSERT INTO users (id, email, name, password, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING").bind(user.id, user.email, user.name, await hashPassword(password), Date.now()),
    mustHaveChanged(),
    ...opening(invite, user),
  ], GONE);
  return { userId: user.id, client: invite.client_id };
}
