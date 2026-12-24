import { daysBetween, shortDay } from "../bookings/days.ts";

/* Counting nights and beds, without a database. A stay runs from the day someone arrives to the morning they leave. */

export type Stay = { id: string; apartment_id: string; model_id: string; name: string; from_on: string; until: string; night_price?: number; told_on: string | null; charge_id: string | null };

export const nights = ({ from_on, until }: Pick<Stay, "from_on" | "until">) => daysBetween(from_on, until);
export const nightsText = (count: number) => (count === 1 ? "1 night" : `${count} nights`);
export const stayText = (stay: Pick<Stay, "from_on" | "until">) => `${shortDay(stay.from_on)} to ${shortDay(stay.until)}, ${nightsText(nights(stay))}`;
/** Who sleeps there on a night. */
export const sleepers = <T extends Pick<Stay, "from_on" | "until">>(stays: T[], night: string) => stays.filter((stay) => stay.from_on <= night && stay.until > night);
