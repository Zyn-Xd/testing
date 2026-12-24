import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { pageUser, requireUser } from "../session";
import type { User } from "../types";

/** Someone at a client, signed in. Everything they can see or do is decided from these ids. */
export type ClientVisit = { org_id: string; org: string; timezone: string; currency: string; client_id: string; name: string; money: 0 | 1; invited_as: string; today: string; user: User };

/** The client behind an account. An archived client looks the same as one that never existed. */
async function findVisit(user: User, clientId: string): Promise<ClientVisit | null> {
  const row = await env.DB.prepare(
    "SELECT a.org_id, o.name AS org, o.timezone, o.currency, a.client_id, c.name, a.money, a.invited_as FROM client_accounts a JOIN orgs o ON o.id = a.org_id JOIN clients c ON c.id = a.client_id AND c.org_id = a.org_id WHERE a.client_id = ? AND a.user_id = ? AND c.status <> 'archived'",
  ).bind(clientId, user.id).first<Omit<ClientVisit, "user" | "today">>();
  return row && { ...row, user, today: todayIn(row.timezone) };
}

/** The start of every API route under /api/studio/as/<client>. */
export async function requireClient(request: Request, clientId: string) {
  const visit = await findVisit(await requireUser(request), clientId);
  if (!visit) throw new Refuse(404, "This page isn’t yours to open, or the agency has closed it.");
  return visit;
}
/** The start of every page under /client/<client>. */
export const pageClient = cache(async (clientId: string) => {
  const user = await pageUser();
  if (!user) redirect("/enter");
  return (await findVisit(user, clientId)) ?? notFound();
});
/** The same for pages about money, which are only there for people the agency chose. */
export async function pageClientMoney(clientId: string) {
  const visit = await pageClient(clientId);
  return visit.money ? visit : notFound();
}
export function needMoney(visit: ClientVisit) {
  if (!visit.money) throw new Refuse(403, "Your account doesn’t show quotes and invoices. Ask the agency if it should.");
  return visit;
}

/** Every client this person can sign in for, with any agency. */
export const clientsOf = async (userId: string) =>
  (await env.DB.prepare("SELECT c.id, c.name, o.name AS org FROM client_accounts a JOIN clients c ON c.id = a.client_id JOIN orgs o ON o.id = a.org_id WHERE a.user_id = ? AND c.status <> 'archived' ORDER BY c.name, o.name").bind(userId).all<{ id: string; name: string; org: string }>()).results;

/** So the agency can tell whether anyone has looked. Once an hour is enough. */
export const markLooked = ({ client_id, user }: ClientVisit) =>
  env.DB.prepare("UPDATE client_accounts SET seen_at = ?1 WHERE client_id = ?2 AND user_id = ?3 AND coalesce(seen_at, 0) < ?1 - 3600000").bind(Date.now(), client_id, user.id).run();
