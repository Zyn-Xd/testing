import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import { columnOn } from "../bookings/day-times";
import { addDays, shortDay, todayIn } from "../bookings/days";
import { readTimeText } from "../bookings/input";
import { getCore } from "../core";
import { day, type Input, oneOf, text } from "../input";
import type { AccountVisit, Visit } from "../me/visit";
import { newId } from "../secrets";
import type { JobStatus, Member } from "../types";
import { clockIn, type Step, stepNames, steps, TAKE_BACK_STEP } from "./steps";

/* Who is on the way, there or finished on a day of a booking. Only what someone says is kept, never where they are. */

const MOST_JOBS = 100;
export type Mark = { id: string; job_id: string; model_id: string; step: Step; clock: string; by_agency: 0 | 1; created_at: number; who: string | null };
type Plan = { job_id: string; time: string; what: string; place: string };
export type DayJob = { id: string; title: string; status: JobStatus; client: string | null; location: string; call_time: string; plan: Plan[]; people: { model_id: string; name: string; said: Mark[] }[] };

const COVERS = "j.starts_on <= ?2 AND coalesce(j.ends_on, j.starts_on) >= ?2";
const JOB = `j.id, j.title, j.status, c.name AS client, ${columnOn("location", "?2")} AS location, ${columnOn("call_time", "?2")} AS call_time FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id`;
const IN_ORDER = "ORDER BY call_time = '', call_time, j.title, j.id";
const MARKS = "SELECT k.id, k.job_id, k.model_id, k.step, k.clock, k.by_agency, k.created_at, u.name AS who FROM shoot_marks k LEFT JOIN users u ON u.id = k.user_id WHERE k.org_id = ?1 AND k.day = ?2";
const PLAN = "SELECT s.job_id, s.time, s.what, s.place FROM booking_schedule s WHERE s.org_id = ?1 AND s.day = ?2";
const inOrder = (said: Mark[]) => said.sort((a, b) => steps.indexOf(a.step) - steps.indexOf(b.step));

/** Every shoot on one day, with who is on it. The earliest call time comes first. */
export async function shootsOn(orgId: string, on: string) {
  const ask = (sql: string) => env.DB.prepare(sql).bind(orgId, on);
  const [jobs, people, marks, plan] = await env.DB.batch<unknown>([
    ask(`SELECT ${JOB} WHERE j.org_id = ?1 AND j.status IN ('confirmed', 'done') AND ${COVERS} ${IN_ORDER} LIMIT ${MOST_JOBS + 1}`),
    ask(`SELECT jm.job_id, jm.model_id, m.name FROM jobs j JOIN job_models jm ON jm.job_id = j.id JOIN models m ON m.id = jm.model_id WHERE j.org_id = ?1 AND j.status IN ('confirmed', 'done') AND ${COVERS} ORDER BY m.name, m.id LIMIT 3000`),
    ask(`${MARKS} LIMIT 9000`),
    ask(`${PLAN} ORDER BY s.time, s.rowid LIMIT 5000`),
  ]);
  const said = marks.results as Mark[];
  const on_it = people.results as { job_id: string; model_id: string; name: string }[];
  return {
    more: jobs.results.length > MOST_JOBS,
    jobs: (jobs.results.slice(0, MOST_JOBS) as Omit<DayJob, "plan" | "people">[]).map((job): DayJob => ({
      ...job,
      plan: (plan.results as Plan[]).filter((line) => line.job_id === job.id),
      people: on_it.filter((person) => person.job_id === job.id).map(({ model_id, name }) => ({ model_id, name, said: inOrder(said.filter((mark) => mark.job_id === job.id && mark.model_id === model_id)) })),
    })),
  };
}

export type OwnShoot = Omit<DayJob, "people"> & { day: string; said: Mark[] };
/** A model's own confirmed work on one day. */
async function shootsOf({ org_id, model_id }: Visit, on: string): Promise<OwnShoot[]> {
  const ask = (sql: string) => env.DB.prepare(sql).bind(org_id, on, model_id);
  const [jobs, marks, plan] = await env.DB.batch<unknown>([
    ask(`SELECT ${JOB} JOIN job_models jm ON jm.job_id = j.id AND jm.model_id = ?3 WHERE j.org_id = ?1 AND j.status = 'confirmed' AND ${COVERS} ${IN_ORDER} LIMIT 20`),
    ask(`${MARKS} AND k.model_id = ?3`),
    ask(`${PLAN} AND EXISTS (SELECT 1 FROM job_models jm WHERE jm.job_id = s.job_id AND jm.model_id = ?3) ORDER BY s.time, s.rowid LIMIT 300`),
  ]);
  return (jobs.results as Omit<OwnShoot, "plan" | "said">[]).map((job) => ({
    ...job, day: on, plan: (plan.results as Plan[]).filter((line) => line.job_id === job.id), said: inOrder((marks.results as Mark[]).filter((mark) => mark.job_id === job.id)),
  }));
}
/** Until this time, a shoot that ran past midnight can still be finished on the day it belongs to. */
const NIGHT_ENDS = "06:00";
/** Today's work, after anything from last night that they came to and haven't finished, or finished so lately that they can still undo it. */
export async function ownShoots(visit: Visit & { timezone: string }) {
  const night = clockIn(visit.timezone, Date.now()) < NIGHT_ENDS;
  const [before, now] = await Promise.all([night ? shootsOf(visit, addDays(visit.today, -1)) : [], shootsOf(visit, visit.today)]);
  return [...before.filter(({ said }) => said.some(({ step }) => step === "here") && !said.some(({ step, created_at }) => step === "done" && created_at < Date.now() - TAKE_BACK_STEP)), ...now];
}
/** The next confirmed job after today, for a day with nothing on. */
export const nextShoot = ({ org_id, model_id, today }: Visit) =>
  env.DB.prepare("SELECT j.id, j.title, j.starts_on FROM jobs j JOIN job_models jm ON jm.job_id = j.id WHERE j.org_id = ? AND jm.model_id = ? AND j.status = 'confirmed' AND j.starts_on > ? ORDER BY j.starts_on, j.id LIMIT 1").bind(org_id, model_id, today).first<{ id: string; title: string; starts_on: string }>();

type New = { orgId: string; jobId: string; modelId: string; userId: string; day: string; step: Step; clock: string; agency: boolean };
/** Writes one down, unless they've already said it or something further on. The database settles two taps at once. */
function add(mark: New, after: Statement[] = []) {
  return env.DB.batch<{ id: string }>([
    env.DB.prepare(
      `INSERT OR IGNORE INTO shoot_marks (id, org_id, job_id, model_id, user_id, day, step, clock, by_agency, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
       WHERE EXISTS (SELECT 1 FROM jobs j JOIN job_models jm ON jm.job_id = j.id AND jm.model_id = ?4 WHERE j.id = ?3 AND j.org_id = ?2 AND (j.status = 'confirmed' OR (?9 = 1 AND j.status = 'done')) AND ?6 BETWEEN j.starts_on AND coalesce(j.ends_on, j.starts_on))
         AND NOT EXISTS (SELECT 1 FROM shoot_marks k WHERE k.job_id = ?3 AND k.model_id = ?4 AND k.day = ?6 AND k.step IN (SELECT value FROM json_each(?11))) RETURNING id`,
    ).bind(newId(), mark.orgId, mark.jobId, mark.modelId, mark.userId, mark.day, mark.step, mark.clock, mark.agency ? 1 : 0, Date.now(), JSON.stringify(steps.slice(steps.indexOf(mark.step)))),
    ...after,
  ]);
}
// Only the last thing said can be taken back, so what's left is always in order.
const LAST = "NOT EXISTS (SELECT 1 FROM shoot_marks x WHERE x.job_id = k.job_id AND x.model_id = k.model_id AND x.day = k.day AND CASE k.step WHEN 'way' THEN x.step IN ('here', 'done') WHEN 'here' THEN x.step = 'done' ELSE 0 END)";

export async function sayStep(visit: AccountVisit, input: Input) {
  const step = oneOf(input.step, steps, "What to say");
  const jobId = text(input.job, "The job", 100);
  const job = (await ownShoots(visit)).find(({ id, day: on }) => id === jobId && (input.day === undefined ? on === visit.today : on === input.day));
  if (!job) throw new Refuse(404, "That job isn’t one of yours today.");
  const [made] = await add({ orgId: visit.org_id, jobId, modelId: visit.model_id, userId: visit.user.id, day: job.day, step, clock: clockIn(visit.timezone, Date.now()), agency: false });
  if (!made.results.length) throw new Refuse(409, "That’s already noted. Load the page again.");
  return made.results[0].id;
}
export async function takeBackStep({ org_id, model_id }: AccountVisit, id: string) {
  const gone = await env.DB.prepare(`DELETE FROM shoot_marks AS k WHERE k.id = ? AND k.org_id = ? AND k.model_id = ? AND k.by_agency = 0 AND k.created_at > ? AND ${LAST} RETURNING id`).bind(id, org_id, model_id, Date.now() - TAKE_BACK_STEP).first();
  if (!gone) throw new Refuse(409, "You can undo the last thing you tapped for 10 minutes. After that, tell your agency.");
}

/** A line in the booking's own history, only if the statement before it changed something. The model's name comes first, which is how it's found if they're erased. */
const noted = ({ org, user }: Member, jobId: string, action: string, detail: string) =>
  env.DB.prepare("INSERT INTO booking_history (id, org_id, job_id, user_id, action, detail, created_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE changes() > 0").bind(newId(), org.id, jobId, user.id, action, detail, Date.now());

/** Someone at the agency notes it for a model who phoned in. They can say when it was. */
export async function noteStep(member: Member, input: Input) {
  const { org, user } = member;
  const step = oneOf(input.step, steps, "What to note");
  const on = day(input.day, "The day") as string;
  const [job, model] = [await getCore("jobs", org.id, input.job), await getCore("models", org.id, input.model)];
  const now = { day: todayIn(org.timezone), clock: clockIn(org.timezone, Date.now()) };
  if (on > now.day) throw new Refuse(400, "That day hasn’t come yet.");
  const given = readTimeText(input.clock, "The time");
  if (!given && on < now.day) throw new Refuse(400, "Say what time it was, because that day is over.");
  if (given && on === now.day && given > now.clock) throw new Refuse(400, "That time hasn’t come yet.");
  if (job.status !== "confirmed" && job.status !== "done") throw new Refuse(409, "This booking isn’t confirmed.");
  const clock = given || now.clock;
  const [made] = await add({ orgId: org.id, jobId: job.id, modelId: model.id, userId: user.id, day: on, step, clock, agency: true }, [noted(member, job.id, `Noted on the day: ${stepNames[step].toLowerCase()}`, `${model.name}, ${shortDay(on)}, ${clock}`)]);
  if (!made.results.length) throw new Refuse(409, "That can’t be noted. They may have said it already, or they aren’t on this booking that day.");
  return made.results[0].id;
}
export async function removeStep(member: Member, id: string) {
  const mark = await env.DB.prepare("SELECT k.job_id, k.step, k.day, m.name FROM shoot_marks k JOIN models m ON m.id = k.model_id WHERE k.id = ? AND k.org_id = ?").bind(id, member.org.id).first<{ job_id: string; step: Step; day: string; name: string }>();
  if (!mark) throw new Refuse(404, "That’s already taken off.");
  const [gone] = await env.DB.batch<{ id: string }>([
    env.DB.prepare(`DELETE FROM shoot_marks AS k WHERE k.id = ? AND k.org_id = ? AND ${LAST} RETURNING id`).bind(id, member.org.id),
    noted(member, mark.job_id, `Took off from the day: ${stepNames[mark.step].toLowerCase()}`, `${mark.name}, ${shortDay(mark.day)}`),
  ]);
  if (!gone.results.length) throw new Refuse(409, "Take off the last thing first.");
}
