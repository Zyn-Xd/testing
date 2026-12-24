import { isDay } from "../../format";
import { env } from "../../server/env";
import { columnOn } from "../bookings/day-times";
import { todayIn } from "../bookings/days";
import { travelNames } from "../bookings/travel-words";
import { statusNames } from "../bookings/status";
import { writeCsv } from "../clients/csv";
import { can } from "../permissions";
import type { Member } from "../types";
import { type Job, type Line, type Person, range, warningsFor, type Without } from "./journeys";

/* Every journey and stay, across bookings. */

const MOST = 1000;
export type TravelAsk = { from: string; to: string; model: string };
type Params = Record<string, string | string[] | undefined>;
const usable = (value: unknown): value is string => isDay(value) && value > "1970-02" && value < "9990";
/** Anything odd in the address is left out, so an old link still opens. */
export function readTravelAsk({ org }: Member, params: Params): TravelAsk {
  const model = typeof params.model === "string" ? params.model.slice(0, 100) : "";
  return { ...range(usable(params.from) ? params.from : todayIn(org.timezone), usable(params.to) ? params.to : null), model };
}

// ?1 is the workspace, ?2 and ?3 the days, ?4 one model or nothing.
const FOR_MODEL = "(?4 = '' OR t.model_id = ?4 OR (t.model_id IS NULL AND EXISTS (SELECT 1 FROM job_models w WHERE w.job_id = t.job_id AND w.model_id = ?4)))";
const SHOWN = `FROM booking_travel t JOIN jobs j ON j.id = t.job_id AND j.org_id = t.org_id WHERE t.org_id = ?1 AND j.status <> 'cancelled' AND t.starts_on <= ?3 AND coalesce(t.ends_on, t.starts_on) >= ?2 AND ${FOR_MODEL}`;

/** `reference` could be used to change a ticket, so it's only read for people who arrange travel. */
export async function loadTravel(member: Member, { from, to, model }: TravelAsk) {
  const { org, role } = member;
  const today = todayIn(org.timezone);
  const ask = (sql: string) => env.DB.prepare(`WITH given AS (SELECT ?1, ?2, ?3, ?4) ${sql}`).bind(org.id, from, to, model);
  const [lines, jobs, people, without] = await env.DB.batch<unknown>([
    ask(`SELECT t.id, t.job_id, j.title AS job, j.status, t.model_id, t.kind, t.what, t.starts_on, t.starts_at, t.ends_on, t.ends_at, t.place_from, t.place_to${can(role, "write") ? ", t.reference" : ""} ${SHOWN} ORDER BY t.starts_on, t.starts_at, t.rowid LIMIT ${MOST + 1}`),
    ask(`SELECT j.id, j.title, j.starts_on, coalesce(j.ends_on, j.starts_on) AS ends_on, ${columnOn("call_time", "j.starts_on")} AS call_time FROM jobs j LEFT JOIN booking_details d ON d.job_id = j.id WHERE j.starts_on IS NOT NULL AND j.id IN (SELECT t.job_id ${SHOWN})`),
    ask(`SELECT jm.job_id, m.id AS model_id, m.name FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.job_id IN (SELECT t.job_id ${SHOWN}) ORDER BY m.name, m.id`),
    env.DB.prepare(
      `SELECT * FROM (SELECT j.id AS job_id, j.title AS job, m.id AS model_id, m.name, coalesce(d.location, '') AS location, coalesce(p.city, '') AS city,
         (SELECT count(*) FROM booking_travel t WHERE t.job_id = j.id) AS others, EXISTS (SELECT 1 FROM booking_travel t WHERE t.job_id = j.id AND (t.model_id IS NULL OR t.model_id = m.id)) AS has
       FROM jobs j JOIN job_models jm ON jm.job_id = j.id JOIN models m ON m.id = jm.model_id LEFT JOIN booking_details d ON d.job_id = j.id LEFT JOIN model_details p ON p.model_id = m.id
       WHERE j.org_id = ?1 AND j.status = 'confirmed' AND j.starts_on BETWEEN max(?2, ?5) AND ?3 AND (?4 = '' OR m.id = ?4) ORDER BY j.starts_on, m.name) WHERE has = 0 LIMIT 200`,
    ).bind(org.id, from, to, model, today),
  ]);
  const shown = (lines.results as Line[]).slice(0, MOST);
  const on: Record<string, Person[]> = {};
  for (const { job_id, ...person } of people.results as (Person & { job_id: string })[]) (on[job_id] ??= []).push(person);
  return { lines: shown, more: lines.results.length > MOST, people: on, warnings: warningsFor({ lines: shown, jobs: jobs.results as Job[], people: on, without: without.results as Without[], today, model }) };
}
export type LoadedTravel = Awaited<ReturnType<typeof loadTravel>>;

/** Whose it is, in words. A line without a model is for everyone on the booking. */
export function whoFor(line: Pick<Line, "job_id" | "model_id">, people: Record<string, Person[]>) {
  const on = people[line.job_id] ?? [];
  if (line.model_id) return on.find((person) => person.model_id === line.model_id)?.name ?? "Someone no longer on it";
  return on.length ? `Everyone: ${on.map(({ name }) => name).join(", ")}` : "Everyone";
}

export async function travelCsv(member: Member, asked: TravelAsk) {
  const { lines, people } = await loadTravel(member, asked);
  const refs = can(member.role, "write");
  return writeCsv([
    ["Starts on", "At", "Ends on", "At", "Kind", "What", "From", "To", "For", "Booking", "Status", ...(refs ? ["Reference"] : [])],
    ...lines.map((line) => [line.starts_on, line.starts_at, line.ends_on ?? "", line.ends_at, travelNames[line.kind], line.what, line.place_from, line.place_to, whoFor(line, people), line.job, statusNames[line.status as keyof typeof statusNames], ...(refs ? [line.reference ?? ""] : [])]),
  ]);
}
