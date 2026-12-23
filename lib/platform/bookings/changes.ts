import { datesText, shortDay } from "./days.ts";
import type { BookingFields } from "./types";

type Named = BookingFields & { client: string | null };

/** What an edit changed, in words for the history. Long texts are named, not copied. Empty when nothing changed. */
export function changesText(before: Named, after: Named) {
  const lines: string[] = [];
  const compare = (name: string, a: string, b: string) => {
    if (a !== b) lines.push(`${name}: ${a || "empty"} → ${b || "empty"}`);
  };
  compare("Name", before.title, after.title);
  if (before.client_id !== after.client_id) lines.push(`Client: ${before.client ?? "none"} → ${after.client ?? "none"}`);
  compare("Dates", datesText(before.starts_on, before.ends_on), datesText(after.starts_on, after.ends_on));
  compare("Location", before.location, after.location);
  compare("Call time", before.call_time, after.call_time);
  if (before.usage_media !== after.usage_media || before.usage_territory !== after.usage_territory || before.usage_length !== after.usage_length) lines.push("Usage changed");
  if ((before.usage_until ?? null) !== (after.usage_until ?? null)) lines.push(`Use ends: ${before.usage_until ? shortDay(before.usage_until) : "not set"} → ${after.usage_until ? shortDay(after.usage_until) : "not set"}`);
  if (before.notes !== after.notes) lines.push("Private notes changed");
  if (before.sheet_notes !== after.sheet_notes) lines.push("Call sheet notes changed");
  return lines.join("\n");
}
