import { kindNames } from "../appointments/clashes.ts";
import type { OwnWork } from "../models/own-page";

/* Pure lists made from a model's work, so they can be tested without a database. */

/** Something they haven't answered yet. `at` is its place on the Work page. */
export type Question = { at: string; ask: string; about: string; day: string | null };
export const unanswered = ({ memos, jobs, castings, consents }: Pick<OwnWork, "memos" | "jobs" | "castings" | "consents">): Question[] => [
  ...memos.filter((m) => m.state === "waiting").map((m) => ({ at: `memo-${m.id}`, ask: "Agree to a deal memo", about: m.memo.title, day: m.memo.starts_on })),
  ...jobs.filter((j) => !j.reply).map((j) => ({ at: `job-${j.id}`, ask: j.status === "option" ? "Can you keep these days free?" : "Can you do this job?", about: j.title, day: j.starts_on })),
  ...castings.filter((c) => !c.reply).map((c) => ({ at: `casting-${c.id}`, ask: "Can you come to a casting?", about: c.title, day: c.shoot_from })),
  ...consents.filter((c) => !c.answer).map((c) => ({ at: `consent-${c.id}`, ask: "Decide on a use of your image", about: c.who, day: c.from_on })),
];

/** One thing in their diary. `to` is the last day, and `time` is empty for things that take the day. */
export type Entry = { at: string; kind: "job" | "option" | "appointment" | "test" | "stay" | "travel" | "unavailable"; title: string; from: string; to: string; time: string; place: string };
export function agenda({ jobs, appointments, tests, stays, dates }: Pick<OwnWork, "jobs" | "appointments" | "tests" | "stays" | "dates">): Entry[] {
  const entries: Entry[] = [
    ...jobs.map((j) => ({ at: `job-${j.id}`, kind: j.status === "option" ? ("option" as const) : ("job" as const), title: j.title, from: j.starts_on, to: j.ends_on ?? j.starts_on, time: j.call_time, place: j.location })),
    ...appointments.map((a) => ({ at: `appointment-${a.id}`, kind: "appointment" as const, title: `${kindNames[a.kind]}${a.client ? ` with ${a.client}` : ""}`, from: a.day, to: a.day, time: a.starts, place: a.place })),
    ...tests.map((t) => ({ at: `test-${t.id}`, kind: "test" as const, title: t.title, from: t.day, to: t.day, time: t.call_time, place: t.place })),
    ...stays.map((s) => ({ at: `stay-${s.id}`, kind: "stay" as const, title: s.place, from: s.from_on, to: s.until, time: "", place: s.address })),
    ...dates.map((d) => ({ at: `date-${d.id}`, kind: d.kind, title: d.note || (d.kind === "travel" ? "Travelling" : "Days off"), from: d.startsOn, to: d.endsOn, time: "", place: "" })),
  ];
  return entries.sort((a, b) => a.from.localeCompare(b.from) || a.time.localeCompare(b.time) || a.title.localeCompare(b.title));
}
export const entryNames: Record<Entry["kind"], string> = { job: "Job", option: "On hold", appointment: "Appointment", test: "Test shoot", stay: "Staying", travel: "Travelling", unavailable: "Unavailable" };
