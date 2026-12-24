import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { day, type Input, items, object, text } from "../input";
import type { Member } from "../types";
import type { BookingDay } from "./day-times";
import { datesText } from "./days";
import { MOST, readTimeText } from "./input";
import { saveChange } from "./save";

export const daysOf = async (orgId: string, jobId: string) =>
  (await env.DB.prepare("SELECT day, call_time, location FROM booking_days WHERE job_id = ? AND org_id = ? ORDER BY day").bind(jobId, orgId).all<BookingDay>()).results;

/** The same bookings with the days that differ on each, in one question however many there are. */
export async function withDays<T extends { id: string }>(orgId: string, bookings: T[]): Promise<(T & { days: BookingDay[] })[]> {
  const { results } = await env.DB.prepare("SELECT job_id, day, call_time, location FROM booking_days WHERE org_id = ? AND job_id IN (SELECT value FROM json_each(?)) ORDER BY day").bind(orgId, JSON.stringify(bookings.map(({ id }) => id))).all<BookingDay & { job_id: string }>();
  return bookings.map((booking) => ({ ...booking, days: results.filter(({ job_id }) => job_id === booking.id).map(({ job_id: _, ...rest }) => rest) }));
}

/** Saves all of a booking's days at once. A day left empty is as the booking says. */
export async function saveDays(member: Member, id: string, input: Input) {
  const { org } = member;
  const job = await getCore("jobs", org.id, id);
  const given = items(input.days, "days", MOST.days).map(object).map((one): BookingDay => ({
    day: day(one.day, "A day") as string, call_time: readTimeText(one.call_time, "A call time"), location: text(one.location, "A place", 300, false),
  }));
  const last = job.ends_on ?? job.starts_on;
  if (given.some((one) => !job.starts_on || one.day < job.starts_on || one.day > last!)) throw new Refuse(409, `Those aren’t all days of this booking, which is ${datesText(job.starts_on, job.ends_on).toLowerCase()}. Load the page again.`);
  if (new Set(given.map((one) => one.day)).size < given.length) throw new Refuse(400, "A day can only be there once.");
  const kept = given.filter((one) => one.call_time || one.location);
  await saveChange({
    member, job, action: "Changed the times of its days", detail: kept.map((one) => `${datesText(one.day, null)}: ${[one.call_time, one.location].filter(Boolean).join(", ")}`).join("\n") || "Every day is as on the booking",
    statements: [
      env.DB.prepare("DELETE FROM booking_days WHERE job_id = ? AND org_id = ?").bind(job.id, org.id),
      env.DB.prepare(
        `INSERT INTO booking_days (job_id, org_id, day, call_time, location) SELECT j.id, j.org_id, value ->> 'day', value ->> 'call_time', value ->> 'location' FROM jobs j, json_each(?3)
         WHERE j.id = ?1 AND j.org_id = ?2 AND value ->> 'day' BETWEEN j.starts_on AND coalesce(j.ends_on, j.starts_on)`,
      ).bind(job.id, org.id, JSON.stringify(kept)),
    ],
  });
}
