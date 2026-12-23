import { isDay } from "@/lib/format";
import { Refuse } from "@/lib/server/http";
import { getCore } from "../core";
import { day, email, items, object, oneOf, text, type Input } from "../input";
import { newId } from "../secrets";
import { daysBetween } from "./days";
import { statuses } from "./status";
import type { BookingFields, Contact, Filters, ItemKind, ScheduleItem } from "./types";

export const MOST = { days: 60, models: 30, schedule: 100, contacts: 30, items: 100, shares: 10 };

export function readTimeText(value: unknown, what: string) {
  const found = text(value, what, 5, false);
  if (found && !/^([01]\d|2[0-3]):[0-5]\d$/.test(found)) throw new Refuse(400, `${what} should look like 09:30.`);
  return found;
}

export function readBooking(input: Input): BookingFields {
  const starts_on = day(input.starts_on, "The first day", false);
  const last = day(input.ends_on, "The last day", false);
  if (last && !starts_on) throw new Refuse(400, "Add the first day too.");
  if (last && starts_on && last < starts_on) throw new Refuse(400, "The last day is before the first.");
  if (last && starts_on && daysBetween(starts_on, last) >= MOST.days) throw new Refuse(400, `A booking can last up to ${MOST.days} days.`);
  const usage_until = day(input.usage_until, "The last day of use", false);
  if (usage_until && starts_on && usage_until < starts_on) throw new Refuse(400, "The last day of use is before the booking.");
  return {
    title: text(input.title, "The name", 120),
    client_id: typeof input.client_id === "string" && input.client_id ? input.client_id : null,
    starts_on,
    ends_on: last ?? starts_on,
    location: text(input.location, "The location", 300, false),
    call_time: readTimeText(input.call_time, "The call time"),
    usage_media: text(input.usage_media, "The media", 200, false),
    usage_territory: text(input.usage_territory, "The territory", 200, false),
    usage_length: text(input.usage_length, "The length of use", 100, false),
    usage_until,
    notes: text(input.notes, "The private notes", 4000, false),
    sheet_notes: text(input.sheet_notes, "The call sheet notes", 4000, false),
  };
}
/** The client someone chose, or null for none. An archived client can stay on a booking but not be newly chosen. */
export async function readClient(orgId: string, id: string | null, current: string | null = null) {
  if (!id) return null;
  const client = await getCore("clients", orgId, id);
  if (client.status === "archived" && id !== current) throw new Refuse(409, "That client is archived.");
  return client;
}

export const readSchedule = (value: unknown): ScheduleItem[] =>
  items(value, "schedule lines", MOST.schedule).map(object).map((item) => ({
    day: day(item.day, "A schedule day") as string,
    time: readTimeText(item.time, "A schedule time"),
    what: text(item.what, "What happens", 300),
    place: text(item.place, "A place", 200, false),
  }));
export const readContacts = (value: unknown): Contact[] =>
  items(value, "contacts", MOST.contacts).map(object).map((item) => ({
    name: text(item.name, "A contact’s name", 100),
    role: text(item.role, "A contact’s job", 100, false),
    phone: text(item.phone, "A phone number", 40, false),
    email: email(item.email, "A contact’s email", false),
    show_details: item.show_details === true,
  }));
export const readItem = (input: Input) => ({ id: newId(), kind: oneOf<ItemKind>(input.kind, ["wardrobe", "packing"], "The list"), label: text(input.label, "The item", 200) });

type Params = Record<string, string | string[] | undefined>;
/** Reads a list's filters from the page's address. One that makes no sense is left out, so an old link still opens. */
export function readFilters(params: Params): Filters {
  const one = (name: string) => (typeof params[name] === "string" ? params[name].trim().slice(0, 100) : "");
  const dayOr = (name: string) => (isDay(one(name)) ? one(name) : "");
  const page = Number(one("page"));
  return { q: one("q"), status: statuses.find((s) => s === one("status")) ?? "", client: one("client"), model: one("model"), branch: one("branch"), from: dayOr("from"), to: dayOr("to"), page: Number.isSafeInteger(page) && page > 0 && page < 100_000 ? page : 1 };
}
export const filtersFrom = (request: Request) => readFilters(Object.fromEntries(new URL(request.url).searchParams));
