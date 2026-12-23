import { Refuse } from "../../server/http";
import { day, email, type Input, oneOf, text, whole } from "../input";
import { type Billing, kindKeys, typeKeys } from "./types";

export const MOST_TAGS = 20;

/** "Beauty, paid late" as separate tags, without repeats. */
export function readTags(value: unknown) {
  const tags = new Map<string, string>();
  for (const part of text(value, "The tags", 900, false).split(/[,;\n]/)) {
    const tag = text(part.replace(/\s+/g, " "), "A tag", 40, false);
    if (tag && !tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag);
  }
  if (tags.size > MOST_TAGS) throw new Refuse(400, `A client can have up to ${MOST_TAGS} tags.`);
  return [...tags.values()];
}

/** Only web links are kept, so a saved address is always safe to open. */
function website(value: unknown) {
  const found = text(value, "The website", 300, false);
  if (!found) return "";
  const full = /^[a-z][a-z\d+.-]*:\/\//i.test(found) ? found : `https://${found}`;
  const url = URL.canParse(full) ? new URL(full) : null;
  if (!url || !/^https?:$/.test(url.protocol) || url.username || !/^[^.]+(\.[^.]+)+$/.test(url.hostname)) throw new Refuse(400, "The website doesn’t look right.");
  return url.pathname === "/" && !url.search && !url.hash ? url.origin : url.href;
}
function phone(value: unknown) {
  const found = text(value, "The phone number", 40, false);
  if (found && !/\d{3}/.test(found.replace(/\D/g, ""))) throw new Refuse(400, "The phone number doesn’t look right.");
  return found;
}

/** One reader for each field, so an import can list every problem in a row and a form shows the first. */
export const clientFields = {
  name: (v: unknown) => text(v, "The name", 120),
  email: (v: unknown) => email(v, "The email address", false),
  type: (v: unknown) => oneOf(v, typeKeys, "The type"),
  website,
  phone,
  source: (v: unknown) => text(v, "Where they came from", 200, false),
  notes: (v: unknown) => text(v, "The notes", 4000, false),
  tags: readTags,
};
export const billingFields = {
  address: (v: unknown) => text(v, "The billing address", 500, false),
  tax_number: (v: unknown) => text(v, "The tax number", 40, false),
  terms_days: (v: unknown) => (v === null || v === undefined || v === "" ? null : whole(v, "The payment terms", 0, 365)),
};
export const contactFields = {
  name: (v: unknown) => text(v, "The contact’s name", 120),
  role: (v: unknown) => text(v, "The contact’s job", 120, false),
  email: (v: unknown) => email(v, "The contact’s email address", false),
  phone,
};
const logFields = {
  kind: (v: unknown) => oneOf(v, kindKeys, "The kind"),
  day: (v: unknown) => day(v, "The date") as string,
  summary: (v: unknown) => text(v, "What was said", 4000),
};
const taskFields = {
  title: (v: unknown) => text(v, "The follow-up", 200),
  due_on: (v: unknown) => day(v, "The due date") as string,
};

type Readers = Record<string, (value: unknown) => unknown>;
type Read<T extends Readers> = { [K in keyof T]: ReturnType<T[K]> };
const read = <T extends Readers>(fields: T, input: Input) => Object.fromEntries(Object.entries(fields).map(([key, reader]) => [key, reader(input[key])])) as Read<T>;

export type ClientInput = Read<typeof clientFields>;
export type ContactInput = Read<typeof contactFields>;
export const checkClient = (input: Input): ClientInput => read(clientFields, input);
export const checkBilling = (input: Input): Billing => read(billingFields, input);
export const checkContact = (input: Input): ContactInput & { main: boolean } => ({ ...read(contactFields, input), main: input.main === true });
export const checkEntry = (input: Input) => read(logFields, input);
export const checkTask = (input: Input) => read(taskFields, input);
