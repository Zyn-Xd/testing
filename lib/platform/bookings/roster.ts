import type { JobStatus } from "../types";
import { addDays, daysBetween } from "./days.ts";

/* Who is free when, worked out without a database so it can be tested on its own. */

export type RosterJob = { id: string; model_id: string; title: string; status: JobStatus; starts_on: string; ends_on: string };
export type RosterDates = { model_id: string; kind: "unavailable" | "travel"; starts_on: string; ends_on: string };
export type CellState = "booked" | "away" | "option" | "travel" | "free";
export type Cell = { day: string; state: CellState; jobs: { id: string; title: string }[] };
export type RosterRow = { id: string; name: string; cells: Cell[]; free: number };

export const MOST_DAYS = 31;
export const cellNames: Record<CellState, string> = { booked: "Booked", away: "Away", option: "On option", travel: "Travelling", free: "Free" };

/** The days to show. A stretch that is backwards or too long is put right rather than refused, because it comes from an address. */
export function stretch(from: string, to: string | null) {
  const last = to && to >= from ? to : addDays(from, 13);
  const count = Math.min(daysBetween(from, last) + 1, MOST_DAYS);
  return Array.from({ length: count }, (_, i) => addDays(from, i));
}

const covers = (item: { starts_on: string; ends_on: string }, day: string) => item.starts_on <= day && item.ends_on >= day;

/** What one model is doing on one day. Being confirmed counts before being away, because someone has to sort that out. */
function cellOf(day: string, jobs: RosterJob[], dates: RosterDates[]): Cell {
  const on = jobs.filter((job) => covers(job, day));
  const fixed = on.filter((job) => job.status === "confirmed" || job.status === "done");
  const held = on.filter((job) => job.status === "option");
  const kinds = dates.filter((date) => covers(date, day)).map((date) => date.kind);
  const state: CellState = fixed.length ? "booked" : kinds.includes("unavailable") ? "away" : held.length ? "option" : kinds.includes("travel") ? "travel" : "free";
  return { day, state, jobs: (fixed.length ? fixed : held).map(({ id, title }) => ({ id, title })) };
}

/** Free means nothing firm in the way. An option or a trip is worth asking about, so it still counts. */
export const isOpen = (state: CellState) => state !== "booked" && state !== "away";

export function roster(models: { id: string; name: string }[], days: string[], jobs: RosterJob[], dates: RosterDates[], onlyOpen = false): RosterRow[] {
  const group = <T extends { model_id: string }>(items: T[]) => Map.groupBy(items, (item) => item.model_id);
  const jobsOf = group(jobs);
  const datesOf = group(dates);
  const rows = models.map((model) => {
    const cells = days.map((day) => cellOf(day, jobsOf.get(model.id) ?? [], datesOf.get(model.id) ?? []));
    return { id: model.id, name: model.name, cells, free: cells.filter((cell) => cell.state === "free").length };
  });
  return onlyOpen ? rows.filter((row) => row.cells.every((cell) => isOpen(cell.state))) : rows;
}
