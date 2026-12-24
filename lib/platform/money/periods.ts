import { addDays } from "../bookings/days.ts";

/* Stretches of days for the money reports. No database, so it can be tested on its own. */

export type Stretch = { from: string; to: string };
const isoDay = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

/** The same day of the month, some months later, or that month's last day when it's too short. */
export function monthsLater(day: string, by: number) {
  const [year, month, date] = [Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 + by, Number(day.slice(8))];
  return isoDay(year, month, Math.min(date, new Date(Date.UTC(year, month + 1, 0)).getUTCDate()));
}

/** Cuts a period into three-month pieces counted from its first day, so a year that begins in April has quarters that do too. The last may be shorter. */
export function quarters({ from, to }: Stretch): Stretch[] {
  const list: Stretch[] = [];
  for (let n = 0, start = from; start <= to; n++) {
    const next = monthsLater(from, (n + 1) * 3);
    const end = addDays(next, -1);
    list.push({ from: start, to: end < to ? end : to });
    start = next;
  }
  return list;
}

export const yearKinds = ["calendar", "april"] as const;
export type YearKind = (typeof yearKinds)[number];
export const yearNames: Record<YearKind, string> = { calendar: "1 January to 31 December", april: "6 April to 5 April (UK tax year)" };
/** The year that begins in `year`. */
export const yearOf = (kind: YearKind, year: number): Stretch => (kind === "calendar" ? { from: `${year}-01-01`, to: `${year}-12-31` } : { from: `${year}-04-06`, to: `${year + 1}-04-05` });
/** The first day's year of the one that `day` is in. */
export const yearWith = (kind: YearKind, day: string) => Number(day.slice(0, 4)) - (kind === "april" && day.slice(5) < "04-06" ? 1 : 0);
export const yearText = (kind: YearKind, year: number) => (kind === "calendar" ? String(year) : `${year}/${String((year + 1) % 100).padStart(2, "0")}`);
