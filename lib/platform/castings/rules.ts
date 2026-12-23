import type { Answer, CastingStatus, Person, Stage } from "./types";

/* Everything here is plain sums and rules, with no database, so it can be tested on its own. */

export const statuses: readonly CastingStatus[] = ["draft", "open", "closed"];
export const statusNames: Record<CastingStatus, string> = { draft: "Draft", open: "Open", closed: "Closed" };
export const stages: readonly Stage[] = ["suggested", "sent", "shortlisted", "callback", "chosen", "passed"];
export const stageNames: Record<Stage, string> = { suggested: "Suggested", sent: "Sent to client", shortlisted: "Shortlisted", callback: "Callback", chosen: "Chosen", passed: "Passed" };
export const answers: readonly Answer[] = ["yes", "maybe", "no"];
export const answerNames: Record<Answer, string> = { yes: "Yes", maybe: "Maybe", no: "No" };

const moves: Record<Stage, readonly Stage[]> = {
  suggested: ["sent", "passed"],
  sent: ["suggested", "shortlisted", "callback", "chosen", "passed"],
  shortlisted: ["sent", "callback", "chosen", "passed"],
  callback: ["shortlisted", "chosen", "passed"],
  chosen: ["shortlisted", "callback", "passed"],
  passed: ["suggested", "sent", "shortlisted"],
};
/** Where someone can go next. A draft hasn't reached the client, so only our own choices can change; a closed casting is settled. */
export function nextStages(status: CastingStatus, from: Stage): readonly Stage[] {
  if (status === "closed") return [];
  return status === "draft" ? moves[from].filter((to) => to === "suggested" || to === "passed") : moves[from];
}
export const canMove = (status: CastingStatus, from: Stage, to: Stage) => nextStages(status, from).includes(to);

/** The team's average to one decimal place. Null when nobody has scored them. */
export const average = (scores: { score: number }[]) => (scores.length ? Math.round((scores.reduce((sum, { score }) => sum + score, 0) / scores.length) * 10) / 10 : null);
/** Best first, then those nobody has scored. People with the same average stay in name order. */
export const byScore = <T extends Pick<Person, "scores">>(people: T[]) => [...people].sort((a, b) => (average(b.scores) ?? 0) - (average(a.scores) ?? 0));

/** What a casting can be changed to. Once it has become a booking it stays closed. */
export function nextStatuses(status: CastingStatus, booked: boolean): readonly CastingStatus[] {
  if (status === "closed") return booked ? [] : ["open"];
  return status === "draft" ? ["open"] : ["closed"];
}
export const canBook = (status: CastingStatus, booked: boolean, chosen: number) => status !== "draft" && !booked && chosen > 0;

/** "09:30" as minutes after midnight. Null when it isn't a time. */
export function readTime(text: unknown) {
  const found = typeof text === "string" ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text) : null;
  return found && Number(found[1]) * 60 + Number(found[2]);
}
export const timeText = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
/** Appointments one after another. Null when they would run past midnight. */
export function makeTimes(starts: number, length: number, count: number) {
  if (starts + length * count > 24 * 60) return null;
  return Array.from({ length: count }, (_, i) => ({ starts: starts + i * length, ends: starts + (i + 1) * length }));
}

export type LinkState = "live" | "ended" | "cancelled";
export const linkState = (link: { expires_at: number; cancelled_at: number | null }, now: number): LinkState => (link.cancelled_at !== null ? "cancelled" : link.expires_at <= now ? "ended" : "live");

/** The day it is somewhere, as YYYY-MM-DD. */
export const dayIn = (timezone: string, time: number) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(time);
