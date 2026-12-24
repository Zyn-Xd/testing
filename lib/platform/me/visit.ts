import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { pageUser, requireUser } from "../session";
import type { User } from "../types";
import type { Who } from "./who";

/** One model looking at their own work, by private link or signed in. Everything they can see or do is decided from these ids. */
export type Visit = { org_id: string; org: string; timezone: string; currency: string; model_id: string; name: string; today: string };
/** The same, for someone with an account. */
export type AccountVisit = Visit & { user: User; who: Who };

/** The model behind an account. A model who has left looks the same as one who never existed. */
async function findVisit(user: User, modelId: string): Promise<AccountVisit | null> {
  const row = await env.DB.prepare(
    "SELECT a.org_id, o.name AS org, o.timezone, o.currency, a.model_id, m.name, a.who FROM model_accounts a JOIN orgs o ON o.id = a.org_id JOIN models m ON m.id = a.model_id AND m.org_id = a.org_id WHERE a.model_id = ? AND a.user_id = ? AND m.status <> 'archived'",
  ).bind(modelId, user.id).first<Omit<AccountVisit, "user" | "today">>();
  return row && { ...row, user, today: todayIn(row.timezone) };
}

/** The start of every API route under /api/studio/me/<model>. */
export async function requireModel(request: Request, modelId: string) {
  const visit = await findVisit(await requireUser(request), modelId);
  if (!visit) throw new Refuse(404, "This page isn’t yours to open, or your agency has closed it.");
  return visit;
}

/** The start of every page under /me/<model>. */
export const pageModel = cache(async (modelId: string) => {
  const user = await pageUser();
  if (!user) redirect("/enter");
  return (await findVisit(user, modelId)) ?? notFound();
});

export type MyModel = { id: string; name: string; org: string; who: Who };
/** Every model this person can sign in as, with any agency. */
export const modelsOf = async (userId: string) =>
  (await env.DB.prepare("SELECT m.id, m.name, o.name AS org, a.who FROM model_accounts a JOIN models m ON m.id = a.model_id JOIN orgs o ON o.id = a.org_id WHERE a.user_id = ? AND m.status <> 'archived' ORDER BY m.name, o.name").bind(userId).all<MyModel>()).results;

/** So the agency can tell whether someone has been looking. */
export const markSeen = ({ model_id, user }: AccountVisit) => env.DB.prepare("UPDATE model_accounts SET seen_at = ? WHERE model_id = ? AND user_id = ?").bind(Date.now(), model_id, user.id).run();
