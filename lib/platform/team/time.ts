/** Times in a workspace's own timezone. Pure, so it can be tested on its own. */

export function isTimezone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 60 || !/^[A-Za-z]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** How far a timezone's clock is ahead of UTC at a moment. */
function ahead(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - at;
}

/** The moment a YYYY-MM-DD day starts. Looks twice, because the clocks may change that day. */
export function dayStart(day: string, timeZone: string) {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const guess = midnight - ahead(midnight, timeZone);
  return midnight - ahead(guess, timeZone);
}
export const dayEnd = (day: string, timeZone: string) => dayStart(new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10), timeZone);

export const whenText = (at: number, timeZone: string) => new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(at);
export const dateText = (at: number, timeZone: string) => new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "long", year: "numeric" }).format(at);
