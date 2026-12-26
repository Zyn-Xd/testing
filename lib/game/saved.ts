import { readLook } from "./look.ts";
import { showOf } from "./shows.ts";
import { type Pace, paces } from "./walk.ts";

/* What the game remembers, on this device only. Nothing is sent anywhere. */

export type Kept = { id: string; name: string; look: string; show: string | null; total: number | null; photo: string };
export type Saved = { best: Record<string, number>; book: Kept[]; pace: Pace; sound: boolean; last: string };
export const emptySave: Saved = { best: {}, book: [], pace: "steady", sound: true, last: "" };
export const MOST_KEPT = 30;
/** Thirty photos this size still fit in what a browser gives one site. */
const MOST_PHOTO = 60_000;
const KEY = "dress-and-walk";

const score = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100;
/** Reads what was saved, leaving out anything that doesn't make sense any more, such as a show that has gone. */
export function readSaved(text: string | null): Saved {
  let found: unknown;
  try { found = JSON.parse(text ?? "null"); } catch { return emptySave; }
  if (!found || typeof found !== "object") return emptySave;
  const { best, book, pace, sound, last } = found as Record<string, unknown>;
  return {
    best: Object.fromEntries(Object.entries(best && typeof best === "object" ? best : {}).filter(([id, total]) => showOf(id) && score(total))),
    book: (Array.isArray(book) ? book : []).flatMap((one): Kept[] => {
      if (!one || typeof one !== "object" || typeof one.id !== "string" || typeof one.name !== "string" || !readLook(one.look)) return [];
      return [{ id: one.id, name: one.name.slice(0, 40), look: one.look, show: typeof one.show === "string" && showOf(one.show) ? one.show : null, total: score(one.total) ? one.total : null, photo: typeof one.photo === "string" && one.photo.startsWith("data:image/") && one.photo.length < MOST_PHOTO ? one.photo : "" }];
    }).slice(0, MOST_KEPT),
    pace: typeof pace === "string" && pace in paces ? (pace as Pace) : emptySave.pace,
    sound: sound !== false,
    last: typeof last === "string" && readLook(last) ? last : "",
  };
}
// A browser can refuse to store anything, such as in a private window. The game still works, it just forgets.
export function loadSaved() {
  try { return readSaved(localStorage.getItem(KEY)); } catch { return emptySave; }
}
export function storeSaved(saved: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* Nothing to do about it. */ }
}
