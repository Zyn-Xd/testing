import { addDays, daysBetween } from "../bookings/days.ts";

/* How a goal is going. Pure, so the sums can be tested without a database. */
export const goalKinds = {
  commission: { name: "Commission", note: "Your commission on issued invoices, before tax", money: true },
  invoiced: { name: "Invoiced", note: "Issued invoices less credit notes, before tax", money: true },
  bookings: { name: "Bookings", note: "Confirmed and done bookings, by their first day", money: false },
  faces: { name: "New faces", note: "Models added to your list", money: false },
} as const;
export type GoalKind = keyof typeof goalKinds;
export const goalKindKeys = Object.keys(goalKinds) as GoalKind[];
/** What happened on each day that anything did. */
export type Daily = Map<string, number>;

export const spanOf = (period: string) => {
  if (period.length === 4) return { from: `${period}-01-01`, to: `${period}-12-31` };
  const from = `${period}-01`;
  return { from, to: addDays(addDays(from, 32).slice(0, 8) + "01", -1) };
};
/** The same day a year before. 29 February becomes the 28th. */
export const yearBefore = (day: string) => (day.endsWith("-02-29") ? `${Number(day.slice(0, 4)) - 1}-02-28` : `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`);
const between = (daily: Daily, from: string, to: string) => [...daily].reduce((sum, [day, value]) => (day >= from && day <= to ? sum + value : sum), 0);

export type Pace = {
  soFar: number;
  /** Already certain for later in the period, such as bookings confirmed for next month. */
  ahead: number;
  /** Null when it's too soon to say, or no longer a guess. */
  expected: number | null;
  /** How `expected` was worked out. */
  by: "days" | "booked" | null;
  state: "waiting" | "early" | "reached" | "on" | "behind" | "missed";
  day: number; days: number; lastThen: number; lastAll: number;
};

/** Too few days make a wild guess: a month needs a week, and a year needs thirty days. */
const enough = (days: number) => (days > 31 ? 30 : 7);

/**
 * The guess is what came in so far, carried on at the same rate for every day of the period. If more than that is already booked, it's what is booked.
 * It knows nothing of busy seasons, which is why last year is always beside it.
 */
export function paceOf(daily: Daily, period: string, target: number, today: string): Pace {
  const { from, to } = spanOf(period);
  const last = { from: yearBefore(from), to: spanOf(period.length === 4 ? String(Number(period) - 1) : `${Number(period.slice(0, 4)) - 1}${period.slice(4)}`).to };
  const until = today > to ? to : today;
  const days = daysBetween(from, to) + 1;
  const day = today < from ? 0 : daysBetween(from, until) + 1;
  const soFar = day ? between(daily, from, until) : 0;
  const ahead = today < to ? between(daily, today < from ? from : addDays(today, 1), to) : 0;
  const base = { soFar, ahead, day, days, lastThen: day ? between(daily, last.from, day === days ? last.to : yearBefore(until)) : 0, lastAll: between(daily, last.from, last.to), expected: null, by: null };
  if (soFar >= target) return { ...base, state: "reached" };
  if (!day) return { ...base, state: "waiting" };
  if (today > to) return { ...base, state: "missed" };
  const [line, booked] = [Math.round((Math.max(0, soFar) / day) * days), soFar + ahead];
  if (day < enough(days) && booked < target) return { ...base, state: "early" };
  const expected = day < enough(days) ? booked : Math.max(line, booked);
  return { ...base, expected, by: booked >= expected ? "booked" : "days", state: expected >= target ? "on" : "behind" };
}
