import type { Slot } from "./types";

/** Appointments for one day, by place, so each room gets its own list. Expects them in order of time. */
export function runningOrder<T extends Pick<Slot, "day" | "place">>(slots: T[]) {
  const days = Map.groupBy(slots, (slot) => slot.day);
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, list]) => ({
    day,
    // "Room 1" and " room 1" are the same place, as they are to the database.
    places: [...Map.groupBy(list, (slot) => slot.place.trim().toLowerCase())].sort(([a], [b]) => a.localeCompare(b)).map(([, slots]) => ({ place: slots[0].place.trim(), slots })),
  }));
}
