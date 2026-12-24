import { moneyText } from "../money.ts";
import { percent } from "./sums.ts";

/* The price list, without the database, so the editor can use it as someone types. */

export const units = ["hour", "half day", "day", "job", "percent"] as const;
export type Unit = (typeof units)[number];
export type Rate = { id: string; name: string; unit: Unit; price: number; note: string };
export const unitNames: Record<Unit, string> = { hour: "For an hour", "half day": "For half a day", day: "For a day", job: "For the whole job", percent: "% of the lines above it" };

export const rateText = ({ unit, price }: Pick<Rate, "unit" | "price">, currency: string) => (unit === "percent" ? `${price / 100}%` : unit === "job" ? moneyText(price, currency) : `${moneyText(price, currency)} ${unit === "half day" ? "a half day" : unit === "hour" ? "an hour" : "a day"}`);

/** A line for a quote. A percentage is worked out from what is on it so far, and says so, because it won't follow later changes. */
export function lineFromRate({ name, unit, price }: Rate, net: number, currency: string) {
  if (unit === "percent") return { description: `${name}, ${price / 100}% of ${moneyText(net, currency)}`, unit_price: percent(net, price) };
  const said = unit === "job" || new RegExp(`\\b${unit}\\b`, "i").test(name); // “Studio day” needs no second “day”.
  return { description: said ? name : `${name}, ${unit}`, unit_price: price };
}
