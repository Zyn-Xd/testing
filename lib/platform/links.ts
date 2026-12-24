import { Refuse } from "../server/http";
import { addDays, todayIn } from "./bookings/days";
import { day } from "./input";
import type { Org } from "./types";

export type MadeLink = { id: string; expires_on: string };
export const isToken = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

/** The last day a new private link works: today at the earliest, a year from now at the latest. */
export function readUntil(org: Pick<Org, "timezone">, value: unknown) {
  const until = day(value, "The last day the link works") as string;
  const today = todayIn(org.timezone);
  if (until < today || until > addDays(today, 366)) throw new Refuse(400, "The link can work for up to a year from today.");
  return until;
}
