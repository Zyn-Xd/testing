import { addDays, daysBetween, shortDay } from "../bookings/days.ts";
import { type Travel, travelNames, type TravelKind } from "../bookings/travel-words.ts";

/* Sums about journeys and stays. No database, so they can be tested alone. They only say what the days and times written down show. */

export type Line = Omit<Travel, "reference"> & { id: string; job_id: string; job: string; status: string; reference?: string };
export type Person = { model_id: string; name: string };

/** One thing on one day: a line that starts, or one from an earlier day that ends. `since` marks a line that began before the days being shown. */
export type Entry = { line: Line; day: string; at: string; moment: "start" | "end" | "since" };
export function byDay(lines: Line[], from: string, to: string): { day: string; entries: Entry[] }[] {
  const entries = lines.flatMap((line): Entry[] => {
    const end = line.ends_on && line.ends_on > line.starts_on ? line.ends_on : null;
    return [
      line.starts_on >= from ? { line, day: line.starts_on, at: line.starts_at, moment: "start" } : { line, day: from, at: "", moment: "since" },
      ...(end && end <= to && end >= from ? [{ line, day: end, at: line.ends_at, moment: "end" } as const] : []),
    ];
  });
  // Something that began before the first day and ends on it only needs its end.
  const kept = entries.filter((one) => !(one.moment === "since" && one.line.ends_on === from));
  const order = { since: 0, end: 1, start: 1 };
  kept.sort((a, b) => a.day.localeCompare(b.day) || order[a.moment] - order[b.moment] || a.at.localeCompare(b.at));
  return [...new Set(kept.map(({ day }) => day))].map((day) => ({ day, entries: kept.filter((one) => one.day === day) }));
}

type Trip = Pick<Line, "kind" | "starts_on" | "starts_at" | "ends_on" | "ends_at">;
const starts = (trip: Trip) => (trip.starts_at ? `${trip.starts_on} ${trip.starts_at}` : null);
/** When it ends, or null when that isn't clear. An end before the start means a missing day, or clocks in two countries. */
function ends(trip: Trip) {
  const end = trip.ends_at ? `${trip.ends_on ?? trip.starts_on} ${trip.ends_at}` : null;
  const start = starts(trip);
  return end && start && end > start ? end : null;
}
/** A hired car is kept for days without anyone being in it, so it says nothing about where someone is. */
const kept = (trip: Trip) => (["car", "other"] satisfies TravelKind[] as TravelKind[]).includes(trip.kind) && trip.ends_on !== null && daysBetween(trip.starts_on, trip.ends_on) > 1;
const travels = (trip: Trip) => trip.kind !== "stay" && !kept(trip);

/** Whether one person would have to be on both at once. */
export function overlap(a: Trip, b: Trip) {
  if (!travels(a) || !travels(b)) return false;
  const [one, two] = [starts(a), starts(b)];
  if (!one || !two) return false;
  if (one === two) return true;
  const end = one < two ? ends(a) : ends(b);
  return end !== null && (one < two ? two : one) < end;
}
/** Whether a journey towards a job gets in after its call time on the first day. */
export function tooLate(trip: Trip, job: { starts_on: string; call_time: string }) {
  if (!job.call_time || !travels(trip)) return false;
  const start = starts(trip);
  const call = `${job.starts_on} ${job.call_time}`;
  // One that leaves later is for afterwards, such as the way home.
  if (trip.starts_on > job.starts_on || (trip.starts_on === job.starts_on && (!start || start >= call))) return false;
  if ((trip.ends_on ?? trip.starts_on) > job.starts_on) return true;
  return trip.ends_at !== "" && !(trip.ends_on === null && trip.ends_at < trip.starts_at) && `${trip.ends_on ?? trip.starts_on} ${trip.ends_at}` > call;
}

export type Job = { id: string; title: string; starts_on: string; ends_on: string; call_time: string };
export type Without = { job_id: string; job: string; model_id: string; name: string; location: string; city: string; others: number };
export type Warning = { kind: "overlap" | "late" | "none"; job_id: string; model_id: string; text: string };
const called = (line: Line) => `${travelNames[line.kind].toLowerCase()} ${line.what}`;

type Facts = { lines: Line[]; jobs: Job[]; people: Record<string, Person[]>; without: Without[]; today: string; model?: string };
/** What someone should look at before it's too late. Things that are over are left out. */
export function warningsFor({ lines, jobs, people, without, today, model = "" }: Facts): Warning[] {
  const ahead = lines.filter((line) => (line.ends_on ?? line.starts_on) >= today);
  const known = new Map(jobs.map((job) => [job.id, job]));
  const each = new Map<string, { person: Person; lines: Line[] }>();
  for (const line of ahead) {
    for (const person of people[line.job_id] ?? []) {
      if ((line.model_id && line.model_id !== person.model_id) || (model && person.model_id !== model)) continue;
      const mine = each.get(person.model_id) ?? { person, lines: [] };
      mine.lines.push(line);
      each.set(person.model_id, mine);
    }
  }
  const found: Warning[] = [];
  for (const { person, lines: mine } of each.values()) {
    const [name, model_id] = [person.name, person.model_id];
    mine.forEach((a, i) => {
      for (const b of mine.slice(i + 1)) if (overlap(a, b)) found.push({ kind: "overlap", job_id: a.job_id, model_id, text: `${name} has two journeys at once by the times written down: ${called(a)} (${a.job}) and ${called(b)} (${b.job}), ${shortDay(a.starts_on > b.starts_on ? a.starts_on : b.starts_on)}.` });
      const job = known.get(a.job_id);
      if (job && tooLate(a, job)) found.push({ kind: "late", job_id: a.job_id, model_id, text: `${name}’s ${called(a)} gets in ${[shortDay(a.ends_on ?? a.starts_on), a.ends_at].filter(Boolean).join(" ")}, after the ${job.call_time} call time of ${a.job} on ${shortDay(job.starts_on)}.` });
    });
  }
  for (const gap of without) {
    if (model && gap.model_id !== model) continue;
    const away = gap.city !== "" && gap.location !== "" && !gap.location.toLowerCase().includes(gap.city.toLowerCase());
    if (gap.others > 0) found.push({ kind: "none", job_id: gap.job_id, model_id: gap.model_id, text: `${gap.name} has no travel written down for ${gap.job}, but other people on it do.` });
    else if (away) found.push({ kind: "none", job_id: gap.job_id, model_id: gap.model_id, text: `${gap.name} has no travel written down for ${gap.job}. Their city is ${gap.city}, and the location doesn’t mention it: ${gap.location}` });
  }
  return found;
}

export const MOST_DAYS = 62;
/** The days asked for, with a sensible end when it's missing, backwards or too far off. */
export function range(from: string, to: string | null, usual = 13) {
  const last = to && to >= from ? to : addDays(from, usual);
  return { from, to: daysBetween(from, last) >= MOST_DAYS ? addDays(from, MOST_DAYS - 1) : last };
}
