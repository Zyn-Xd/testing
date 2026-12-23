import type { OptionDay } from "./types";

const DAY = 86_400_000;
export const addDays = (day: string, by: number) => new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
/** The seven days around a day, Monday first. */
export function weekOf(day: string) {
  const monday = addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
/** What day it is now where the workspace is. */
export const todayIn = (timezone: string, now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDay = (day: string) => `${Number(day.slice(8))} ${months[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
export function datesText(from: string | null, to: string | null) {
  if (!from) return "No dates yet";
  return !to || to === from ? shortDay(from) : `${shortDay(from)} to ${shortDay(to)}`;
}

const places = ["First", "Second", "Third", "Fourth", "Fifth"];
export const rankName = (rank: number) => `${places[rank - 1] ?? `Number ${rank}`} option`;

export type OptionRun = { from: string; to: string; rank: number; state: OptionDay["state"] };
/** Joins days in a row that have the same place and state. Expects one model's options in date order. */
export function optionRuns(options: OptionDay[]) {
  const runs: OptionRun[] = [];
  for (const { day, rank, state } of options) {
    const last = runs.at(-1);
    if (last && addDays(last.to, 1) === day && last.state === state && (state !== "live" || last.rank === rank)) last.to = day;
    else runs.push({ from: day, to: day, rank, state });
  }
  return runs;
}
