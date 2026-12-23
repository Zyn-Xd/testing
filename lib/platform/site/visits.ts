import { env } from "../../server/env";
import { addDays, todayIn } from "../bookings/days";
import type { Org } from "../types";

const KEEP_DAYS = 400;

/** Counts one opening of a page. A count that fails must never keep a visitor from the page. */
export async function countVisit(orgId: string, timezone: string, slug: string) {
  const today = todayIn(timezone);
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO site_visits (org_id, day, slug) VALUES (?, ?, ?) ON CONFLICT (org_id, day, slug) DO UPDATE SET views = views + 1").bind(orgId, today, slug),
      env.DB.prepare("DELETE FROM site_visits WHERE org_id = ? AND day < ?").bind(orgId, addDays(today, -KEEP_DAYS)),
    ]);
  } catch (error) {
    console.error("A visit wasn't counted.", error);
  }
}

export type Visits = { days: { day: string; views: number }[]; pages: { slug: string; model: string | null; views: number }[]; total: number; before: number };
/** The last `length` days up to today, the pages opened most, and the same number of days before that to compare with. */
export async function visitsOf(org: Org, length: number): Promise<Visits> {
  const today = todayIn(org.timezone);
  const from = addDays(today, 1 - length);
  const [byDay, pages, before] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare("SELECT day, sum(views) AS views FROM site_visits WHERE org_id = ? AND day BETWEEN ? AND ? GROUP BY day").bind(org.id, from, today),
    env.DB.prepare(
      `SELECT v.slug, m.name AS model, sum(v.views) AS views FROM site_visits v LEFT JOIN models m ON m.org_id = v.org_id AND v.slug = 'model/' || m.id
       WHERE v.org_id = ? AND v.day BETWEEN ? AND ? GROUP BY v.slug, m.name ORDER BY views DESC, v.slug LIMIT 20`,
    ).bind(org.id, from, today),
    env.DB.prepare("SELECT coalesce(sum(views), 0) AS views FROM site_visits WHERE org_id = ? AND day >= ? AND day < ?").bind(org.id, addDays(from, -length), from),
  ]);
  const found = new Map((byDay.results as { day: string; views: number }[]).map((row) => [row.day, row.views]));
  const days = Array.from({ length }, (_, i) => addDays(from, i)).map((day) => ({ day, views: found.get(day) ?? 0 }));
  return { days, pages: pages.results as Visits["pages"], total: days.reduce((sum, { views }) => sum + views, 0), before: Number(before.results[0]?.views ?? 0) };
}
