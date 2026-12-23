import { cookies, headers } from "next/headers";
import { cache } from "react";
import { todayInLondon } from "../format";
import { startContent, startEmail, startStats } from "../start";
import type { AdminData, Booking, BookingRequest, BookingStatus, JobRecord, Lang, SiteData } from "../types";
import { env } from "./env";

const start: SiteData = { content: startContent, stats: startStats, email: startEmail, days: [], photos: {} };

export async function loadSite(): Promise<SiteData> {
  const [days, settings, photos] = await env.DB.batch<Record<string, string | number>>([
    env.DB.prepare("SELECT day FROM days WHERE day >= ? ORDER BY day").bind(todayInLondon()),
    env.DB.prepare("SELECT k, v FROM settings"),
    env.DB.prepare("SELECT key, v FROM photos"),
  ]);
  const saved = Object.fromEntries(settings.results.map((r) => [r.k, JSON.parse(String(r.v))]));
  return {
    content: { ...startContent, ...saved.content },
    stats: { ...startStats, ...saved.stats },
    email: saved.email || startEmail,
    days: days.results.map((r) => String(r.day)),
    photos: Object.fromEntries(photos.results.map((r) => [r.key, Number(r.v)])),
  };
}

/** For visitors: if saved data can't be read, the site still opens with its starting words. Read once per visit. */
export const loadSiteSafely = cache(async () => {
  try {
    return await loadSite();
  } catch (error) {
    console.error("Showing the starting content", error);
    return start;
  }
});

export async function loadAdmin(): Promise<AdminData> {
  const [site, bookings, records] = await Promise.all([
    loadSite(),
    env.DB.prepare("SELECT id, at, status, data FROM bookings ORDER BY at DESC LIMIT 500").all<{ id: number; at: number; status: BookingStatus; data: string }>(),
    env.DB.prepare("SELECT booking, data FROM job_records").all<{ booking: number; data: string }>(),
  ]);
  return {
    ...site,
    bookings: bookings.results.map((b): Booking => ({ ...b, data: JSON.parse(b.data) as BookingRequest })),
    records: Object.fromEntries(records.results.map((r) => [r.booking, JSON.parse(r.data) as JobRecord])),
  };
}

/** The visitor's own choice first, then their browser's language. */
export async function visitorLang(asked?: string | string[]): Promise<Lang> {
  if (asked === "fr" || asked === "en") return asked;
  const chosen = (await cookies()).get("lang")?.value;
  if (chosen === "fr" || chosen === "en") return chosen;
  return (await headers()).get("accept-language")?.trim().toLowerCase().startsWith("fr") ? "fr" : "en";
}
