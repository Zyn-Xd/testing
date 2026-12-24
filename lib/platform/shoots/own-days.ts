import { addDays } from "../bookings/days.ts";
import type { Sent } from "./sent-hours";

/* No database, so it can be tested alone. */

type Times = Pick<Sent, "starts" | "ends" | "break_minutes">;
/** One day of one job. `noted` is what counts. `sent` is the last thing the model sent, unless it was agreed. */
export type OwnDay = { job_id: string; title: string; day: string; noted: Times | null; sent: Sent | null };

type Facts = { jobs: { id: string; title: string; starts_on: string; ends_on: string }[]; noted: (Times & { job_id: string; day: string })[]; sent: Sent[]; since: string; today: string };
/** `sent` has to be in the order it was sent. */
export function ownDays({ jobs, noted, sent, since, today }: Facts): OwnDay[] {
  const key = (job: string, day: string) => `${job}|${day}`;
  const hours = new Map(noted.map((line) => [key(line.job_id, line.day), line]));
  const last = new Map(sent.map((line) => [key(line.job_id, line.day), line]));
  const days: OwnDay[] = [];
  for (const job of jobs) {
    const [from, to] = [job.starts_on > since ? job.starts_on : since, job.ends_on < today ? job.ends_on : today];
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const at = key(job.id, day);
      const mine = last.get(at);
      // Agreed hours that are no longer on the booking were taken off, so the day can be sent again.
      days.push({ job_id: job.id, title: job.title, day, noted: hours.get(at) ?? null, sent: mine && mine.state !== "agreed" ? mine : null });
    }
  }
  return days.sort((a, b) => b.day.localeCompare(a.day) || a.title.localeCompare(b.title));
}
