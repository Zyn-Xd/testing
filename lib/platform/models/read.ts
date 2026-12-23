import { Refuse } from "../../server/http";
import { day, email, type Input, items, oneOf, text } from "../input";
import { isEmpty, sizes } from "./rules";
import type { DateKind, DatedMeasurements, Details } from "./types";

/* Checks on what people send. */

function labels(value: unknown, what: string) {
  const found = items(value ?? [], what, 20).map((label) => text(label, `One of the ${what}`, 40));
  if (found.some((label) => label.includes(","))) throw new Refuse(400, `The ${what} can’t have commas in them.`);
  return found;
}

export function readDetails(input: Input, today: string): Details {
  const bornOn = day(input.bornOn, "The date of birth", false);
  if (bornOn && (bornOn > today || bornOn < "1900-01-01")) throw new Refuse(400, "The date of birth doesn’t look right.");
  return {
    name: text(input.name, "The name", 120),
    email: email(input.email, "The email address", false),
    phone: text(input.phone, "The phone number", 40, false),
    pronouns: text(input.pronouns, "The pronouns", 40, false),
    bornOn,
    city: text(input.city, "The base city", 80, false),
    languages: text(input.languages, "The list of languages", 200, false),
    notes: text(input.notes, "The notes", 4000, false),
    tags: labels(input.tags, "tags"),
    skills: labels(input.skills, "skills"),
  };
}

/** A size in cm or an EU shoe size, to the nearest half. */
function size(value: unknown, { name, min, max }: (typeof sizes)[number]) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" || !Number.isInteger(value * 2) || value < min || value > max) throw new Refuse(400, `${name} should be from ${min} to ${max}, in whole or half numbers.`);
  return value;
}
export function readMeasurements(input: Input, today: string): DatedMeasurements {
  const takenOn = day(input.takenOn, "The date measured")!;
  if (takenOn > today || takenOn < "1950-01-01") throw new Refuse(400, "The date measured should be today or earlier.");
  const [height, chest, waist, hips, inseam, shoe] = sizes.map((s) => size(input[s.key], s));
  const found = { takenOn, height, chest, waist, hips, inseam, shoe, hair: text(input.hair, "The hair colour", 40, false), eyes: text(input.eyes, "The eye colour", 40, false) };
  if (isEmpty(found)) throw new Refuse(400, "Fill in at least one measurement.");
  return found;
}

export function readDates(input: Input): { kind: DateKind; startsOn: string; endsOn: string; note: string } {
  const kind = oneOf(input.kind, ["unavailable", "travel"] as const, "The kind of dates");
  const startsOn = day(input.startsOn, "The first day")!;
  const endsOn = day(input.endsOn, "The last day", false) ?? startsOn;
  if (endsOn < startsOn) throw new Refuse(400, "The last day is before the first day.");
  return { kind, startsOn, endsOn, note: text(input.note, kind === "travel" ? "The place" : "The reason", 120) };
}

export const statusFilters = ["current", "active", "paused", "archived"] as const;
export const sorts = { name: "Name", newest: "Newest first", tallest: "Tallest first", shortest: "Shortest first" } as const;
export type Filters = {
  sort: keyof typeof sorts;
  search: string;
  status: (typeof statusFilters)[number];
  tag: string;
  skill: string;
  /** A branch’s id, "none" for models without one, or empty for everyone. */
  branch: string;
  from: string | null;
  to: string | null;
  ranges: { key: (typeof sizes)[number]["key"]; min: number | null; max: number | null }[];
  page: number;
};
/** Reads the roster's filters from an address, for both the page and the API. */
export function readFilters(params: URLSearchParams): Filters {
  const number = (key: string, what: string, max: number) => {
    const value = params.get(key);
    if (!value) return null;
    if (!/^\d{1,4}(\.\d)?$/.test(value) || Number(value) > max) throw new Refuse(400, `${what} isn’t a number we can use.`);
    return Number(value);
  };
  const one = day(params.get("from"), "The first day", false);
  const two = day(params.get("to"), "The last day", false);
  const from = one ?? two;
  const to = two ?? one;
  if (from && to && to < from) throw new Refuse(400, "The last day is before the first day.");
  const ranges = sizes.map(({ key, name }) => ({ key, min: number(`${key}Min`, `${name}, from`, 999), max: number(`${key}Max`, `${name}, to`, 999) })).filter((r) => r.min !== null || r.max !== null);
  return {
    search: text(params.get("search"), "The search", 100, false),
    status: oneOf(params.get("status") || "current", statusFilters, "The status"),
    tag: text(params.get("tag"), "The tag", 40, false),
    skill: text(params.get("skill"), "The skill", 40, false),
    branch: text(params.get("branch"), "The branch", 60, false),
    sort: oneOf(params.get("sort") || "name", Object.keys(sorts) as (keyof typeof sorts)[], "The order"),
    from,
    to,
    ranges,
    page: Math.max(1, Math.floor(number("page", "The page", 1000) ?? 1)),
  };
}
