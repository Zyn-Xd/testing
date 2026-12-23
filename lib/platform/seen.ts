import { Refuse } from "../server/http";
import { hashToken } from "./secrets";

/** A short mark for how a record looks right now. A form carries it, so saving can tell whether the record changed while it was open. */
export const markOf = async (fields: Record<string, unknown>) =>
  (await hashToken(JSON.stringify(Object.entries(fields).sort(([a], [b]) => (a < b ? -1 : 1))))).slice(0, 16);

/** Refuses to save over someone else's change. A request without a mark is let through, as before. */
export async function needUnchanged(seen: unknown, fields: Record<string, unknown>, what: string) {
  if (typeof seen === "string" && seen && seen !== (await markOf(fields))) throw new Refuse(409, `Someone else changed this ${what} after you opened it. Copy anything you typed, then open the page again.`);
}
