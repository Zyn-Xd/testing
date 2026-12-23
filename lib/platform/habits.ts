import { daysBetween } from "./bookings/days.ts";

/* How often clients come back, worked out from the first days of their bookings. No database, so it can be tested on its own. */

export type Habit = "new" | "regular" | "quiet" | "lost";
export const habitNames: Record<Habit, string> = { new: "New", regular: "Regular", quiet: "Gone quiet", lost: "Not for a year" };
export const habitWords: Record<Habit, string> = {
  new: "Booked for the first time in the last year.",
  regular: "Still booking about as often as they used to.",
  quiet: "It has been much longer than their usual gap.",
  lost: "No booking for a year or more.",
};
const YEAR = 365;
const LATE = 1.5;

export type ClientHabit = { habit: Habit; first: string; last: string; count: number; lastYear: number; yearBefore: number; gap: number | null };

/** `days` are the days a client's bookings started, up to today, oldest first. */
export function habitOf(days: string[], today: string): ClientHabit | null {
  const past = days.filter((day) => day <= today);
  if (!past.length) return null;
  const [first, last] = [past[0], past[past.length - 1]];
  const ago = (day: string) => daysBetween(day, today);
  const gap = past.length > 1 ? Math.round(daysBetween(first, last) / (past.length - 1)) : null;
  // Someone who books twice in one week isn't late the week after, so a gap counts as a month at least.
  const late = past.length > 2 && gap !== null && ago(last) > Math.max(30, gap) * LATE;
  const habit: Habit = ago(last) >= YEAR ? "lost" : late ? "quiet" : ago(first) < YEAR ? "new" : "regular";
  return { habit, first, last, count: past.length, lastYear: past.filter((day) => ago(day) < YEAR).length, yearBefore: past.filter((day) => ago(day) >= YEAR && ago(day) < 2 * YEAR).length, gap };
}

/** Of the clients who booked between one and two years ago, how many booked again in the last year. Null when there were none. */
export function keptShare(habits: ClientHabit[]) {
  const before = habits.filter((habit) => habit.yearBefore > 0);
  return before.length ? { before: before.length, kept: before.filter((habit) => habit.lastYear > 0).length } : null;
}
