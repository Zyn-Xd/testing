import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { env } from "../server/env";
import { Refuse } from "../server/http";
import { can, type Permission } from "./permissions";
import { hashToken, newToken } from "./secrets";
import { deviceName } from "./team/device-name";
import type { Member, Org, Role, User } from "./types";

const COOKIE = "__Host-studio";
const LENGTH = 14 * 24 * 3_600_000;
const cookie = (value: string, seconds: number) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
const tokenFrom = (request: Request) => (request.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

/** Signs this browser in. The device is named now, so someone looking for a sign-in they don’t know sees more than a date. */
export async function startSession(request: Request, userId: string) {
  const token = newToken();
  const hash = await hashToken(token);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM user_sessions WHERE expires_at < ?").bind(now),
    env.DB.prepare("INSERT INTO user_sessions (hash, user_id, expires_at) VALUES (?, ?, ?)").bind(hash, userId, now + LENGTH),
    env.DB.prepare("INSERT INTO account_devices (hash, name, seen_at) VALUES (?, ?, ?)").bind(hash, deviceName(request.headers.get("user-agent")), now),
  ]);
  return cookie(token, LENGTH / 1000);
}
export async function endSession(request: Request) {
  const token = tokenFrom(request);
  if (token) await env.DB.prepare("DELETE FROM user_sessions WHERE hash = ?").bind(await hashToken(token)).run();
  return cookie("", 0);
}

const findUser = async (token: string | undefined) =>
  token
    ? env.DB.prepare("SELECT u.id, u.email, u.name FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires_at > ?").bind(await hashToken(token), Date.now()).first<User>()
    : null;

async function findMember(user: User, handle: string): Promise<Member | null> {
  const row = await env.DB.prepare("SELECT o.id, o.handle, o.name, o.kind, o.currency, o.timezone, m.role FROM members m JOIN orgs o ON o.id = m.org_id WHERE o.handle = ? AND m.user_id = ?")
    .bind(handle, user.id)
    .first<Org & { role: Role }>();
  if (!row) return null;
  const { role, ...org } = row;
  return { user, org, role };
}

/* For API routes */
export async function requireUser(request: Request): Promise<User> {
  const user = await findUser(tokenFrom(request));
  if (!user) throw new Refuse(401, "Please sign in.");
  return user;
}
/** The start of every workspace API route. A workspace you don't belong to looks the same as one that doesn't exist. */
export async function requireMember(request: Request, handle: string, permission: Permission): Promise<Member> {
  const member = await findMember(await requireUser(request), handle);
  if (!member) throw new Refuse(404, "There is no such workspace.");
  if (!can(member.role, permission)) throw new Refuse(403, "Your role doesn’t allow that.");
  return member;
}

/* For pages */
export const pageUser = cache(async () => findUser((await cookies()).get(COOKIE)?.value));
const pageMemberOf = cache(async (handle: string) => {
  const user = await pageUser();
  if (!user) redirect("/enter");
  return findMember(user, handle);
});
/** The start of every workspace page. */
export async function pageMember(handle: string, permission: Permission = "read"): Promise<Member> {
  const member = await pageMemberOf(handle);
  if (!member || !can(member.role, permission)) notFound();
  return member;
}
