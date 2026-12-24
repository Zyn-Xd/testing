import { datesText } from "./days.ts";

/* Days of a booking that start at another time, or somewhere else. No database, so it can be tested alone. */

/** An empty call time or location means as on the booking. */
export type BookingDay = { day: string; call_time: string; location: string };

type Usual = { call_time: string; location: string };
/** What counts on one day: what was written for that day, or else what the booking says. */
export function onDay({ call_time, location }: Usual, days: BookingDay[], day: string): Usual {
  const own = days.find((one) => one.day === day);
  return { call_time: own?.call_time || call_time, location: own?.location || location };
}
/** "5 May 2027: 11:00, Studio 2", one line for each day that differs. */
export const dayLines = (days: BookingDay[]) => days.map(({ day, call_time, location }) => `${datesText(day, null)}: ${[call_time, location].filter(Boolean).join(", ")}`);

/** For a query that has the booking as `j` and its details as `d`: one column, as it is on a given day. */
export const columnOn = (column: "call_time" | "location", day: string) =>
  `coalesce((SELECT nullif(x.${column}, '') FROM booking_days x WHERE x.job_id = j.id AND x.org_id = j.org_id AND x.day = ${day}), d.${column}, '')`;
