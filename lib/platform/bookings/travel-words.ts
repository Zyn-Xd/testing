import { shortDay } from "./days.ts";

export const travelKinds = ["flight", "train", "car", "stay", "other"] as const;
export type TravelKind = (typeof travelKinds)[number];
export const travelNames: Record<TravelKind, string> = { flight: "Flight", train: "Train", car: "Car", stay: "Place to stay", other: "Other" };

export type Travel = { model_id: string | null; kind: TravelKind; what: string; starts_on: string; starts_at: string; ends_on: string | null; ends_at: string; place_from: string; place_to: string; reference: string };
/** What may go on the call sheet: whose it is, and nothing someone could use to change the ticket. */
export type SheetTravel = Omit<Travel, "reference" | "model_id"> & { who: string | null };

/** "4 May 2027 09:15 to 11:40", with the second day only when it is a different one. */
export function travelTimes({ starts_on, starts_at, ends_on, ends_at }: Pick<Travel, "starts_on" | "starts_at" | "ends_on" | "ends_at">) {
  const from = [shortDay(starts_on), starts_at].filter(Boolean).join(" ");
  const to = [ends_on && ends_on !== starts_on && shortDay(ends_on), ends_at].filter(Boolean).join(" ");
  return to ? `${from} to ${to}` : from;
}
/** A stay has one place, so only the first is used for it. */
export const travelPlaces = ({ kind, place_from, place_to }: Pick<Travel, "kind" | "place_from" | "place_to">) =>
  kind === "stay" ? place_from : [place_from, place_to].filter(Boolean).join(" to ");
