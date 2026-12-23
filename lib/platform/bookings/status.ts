import type { JobStatus } from "../types";

/** The only place that says how a booking may move from one status to another. */
export const statuses: readonly JobStatus[] = ["enquiry", "option", "confirmed", "done", "cancelled"];
export const statusNames: Record<JobStatus, string> = { enquiry: "Enquiry", option: "Option", confirmed: "Confirmed", done: "Done", cancelled: "Cancelled" };

const moves: Record<JobStatus, Partial<Record<JobStatus, string>>> = {
  enquiry: { option: "Place options", confirmed: "Confirm", cancelled: "Cancel booking" },
  option: { confirmed: "Confirm", enquiry: "Back to enquiry", cancelled: "Cancel booking" },
  confirmed: { done: "Mark as done", option: "Back to option", cancelled: "Cancel booking" },
  done: { confirmed: "Not done yet" },
  cancelled: { enquiry: "Reopen" },
};
/** Where a booking can go next, with the words for each button. */
export const movesFrom = (from: JobStatus) => Object.entries(moves[from]) as [JobStatus, string][];

export type MoveFacts = { from: JobStatus; to: JobStatus; starts_on: string | null; ends_on: string | null; models: number; today: string };
/** Why this move isn't allowed, or null when it is. Clashes are checked while saving, not here. */
export function whyNot({ from, to, starts_on, ends_on, models, today }: MoveFacts): string | null {
  if (!moves[from][to]) return `A booking can’t go from ${statusNames[from].toLowerCase()} to ${statusNames[to].toLowerCase()}.`;
  if (to !== "option" && to !== "confirmed" && to !== "done") return null;
  if (!starts_on) return "Add the dates first.";
  if (!models) return "Add a model first.";
  if (to === "done" && (ends_on ?? starts_on) > today) return "It can’t be done before its last day.";
  return null;
}
