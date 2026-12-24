/*
 * What the agency's own tools can read, one field at a time. The answers, the checks and the guide in the studio are all made from this list, so they can't disagree.
 * In the SQL: ?1 is the workspace and ?5 the latest birthday of someone who is 18 today.
 * Left out on purpose: notes, files, dates of birth, papers, models' and contacts' own email addresses and phone numbers, and anything written in a conversation.
 */
export const scopes = {
  bookings: { name: "Bookings", note: "Bookings, with the names of their client and models." },
  models: { name: "Models", note: "Models, with measurements for those known to be 18 or over." },
  clients: { name: "Clients", note: "Clients, with the company’s own email, phone and website." },
  money: { name: "Money", note: "Invoices and credit notes, and the fees on bookings." },
} as const;
export type Scope = keyof typeof scopes;
export const scopeKeys = Object.keys(scopes) as Scope[];

type Kind = "text" | "day" | "time" | "whole" | "json";
export type Field = { sql: string; kind: Kind; note: string; example: unknown; /** Only there for a key that may read money. */ money?: true };
export type Part = { scope: Scope; name: string; one: string; from: string; where: string; at: string; fields: Record<string, Field> };

const ID = "7d0f3c1a-5b2e-4c57-9a51-0c6b8e1d2f34";
const [MODEL, CLIENT, JOB] = ["b1c7e0d2-8f4a-4f0e-8c55-3e2a9d7f6b10", "2f9a4d6e-1c3b-4a8d-b7e0-5d8c6f1a2b3c", "9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b"];
const people = (fee: string) => `(SELECT json_group_array(json(v)) FROM (SELECT json_object('id', m.id, 'name', m.name${fee}) AS v FROM job_models w JOIN models m ON m.id = w.model_id AND m.org_id = w.org_id WHERE w.job_id = t.id AND w.org_id = t.org_id ORDER BY m.name, m.id))`;
const labels = (kind: string) => `(SELECT json_group_array(label) FROM (SELECT label FROM model_labels l WHERE l.model_id = t.id AND l.org_id = t.org_id AND l.kind = '${kind}' ORDER BY label))`;
const signed = (column: string) => `(CASE t.kind WHEN 'credit' THEN -t.${column} ELSE t.${column} END)`;
const updated: Field = { sql: "t.updated_at", kind: "time", note: "When it last changed", example: "2026-05-14T09:30:00.000Z" };
const id: Field = { sql: "t.id", kind: "text", note: "Never changes", example: ID };

export const parts = {
  models: {
    scope: "models", name: "Models", one: "model", at: "models",
    from: "models t LEFT JOIN model_details d ON d.model_id = t.id AND d.org_id = t.org_id LEFT JOIN branches b ON b.id = t.branch_id AND b.org_id = t.org_id",
    where: "1",
    fields: {
      id, name: { sql: "t.name", kind: "text", note: "The name you use for them", example: "Example Model" },
      status: { sql: "t.status", kind: "text", note: "active, paused or archived", example: "active" },
      branch: { sql: "b.name", kind: "text", note: "Your branch, or null", example: "London" },
      city: { sql: "coalesce(d.city, '')", kind: "text", note: "Where they’re based", example: "Leeds" },
      tags: { sql: labels("tag"), kind: "json", note: "A list of tags", example: ["curve"] },
      skills: { sql: labels("skill"), kind: "json", note: "A list of skills", example: ["ballet"] },
      measurements: {
        sql: "(CASE WHEN d.born_on <= ?5 THEN (SELECT json_object('taken_on', s.taken_on, 'height', s.height, 'chest', s.chest, 'waist', s.waist, 'hips', s.hips, 'inseam', s.inseam, 'shoe', s.shoe, 'hair', s.hair, 'eyes', s.eyes) FROM model_measurements s WHERE s.model_id = t.id AND s.org_id = t.org_id ORDER BY s.taken_on DESC LIMIT 1) END)",
        kind: "json", note: "The latest, in centimetres with EU shoe sizes. Null when there are none, for anyone under 18, and when there’s no date of birth to tell",
        example: { taken_on: "2026-03-02", height: 178, chest: 84, waist: 62, hips: 90, inseam: 81, shoe: 40, hair: "Brown", eyes: "Green" },
      },
      updated_at: updated,
    },
  },
  bookings: {
    scope: "bookings", name: "Bookings", one: "booking", at: "bookings",
    from: "jobs t LEFT JOIN clients c ON c.id = t.client_id AND c.org_id = t.org_id LEFT JOIN booking_details d ON d.job_id = t.id AND d.org_id = t.org_id LEFT JOIN branches b ON b.id = t.branch_id AND b.org_id = t.org_id",
    where: "1",
    fields: {
      id, title: { sql: "t.title", kind: "text", note: "The booking’s name", example: "Example shoot" },
      status: { sql: "t.status", kind: "text", note: "enquiry, option, confirmed, done or cancelled", example: "confirmed" },
      starts_on: { sql: "t.starts_on", kind: "day", note: "First day, or null", example: "2026-06-01" },
      ends_on: { sql: "coalesce(t.ends_on, t.starts_on)", kind: "day", note: "Last day, or null", example: "2026-06-02" },
      call_time: { sql: "coalesce(d.call_time, '')", kind: "text", note: "24-hour clock, or empty", example: "09:30" },
      location: { sql: "coalesce(d.location, '')", kind: "text", note: "Where it is", example: "Studio 2" },
      branch: { sql: "b.name", kind: "text", note: "Your branch, or null", example: "London" },
      days: { sql: "(SELECT json_group_array(json(v)) FROM (SELECT json_object('day', x.day, 'call_time', x.call_time, 'location', x.location) AS v FROM booking_days x WHERE x.job_id = t.id AND x.org_id = t.org_id ORDER BY x.day))", kind: "json", note: "Days with their own call time or place. Empty text means as on the booking", example: [{ day: "2026-06-02", call_time: "11:00", location: "" }] },
      client_id: { sql: "c.id", kind: "text", note: "The client, or null", example: CLIENT },
      client_name: { sql: "c.name", kind: "text", note: "Their name, or null", example: "Example Client" },
      models: { sql: people(""), kind: "json", note: "Everyone on it, with their id and name", example: [{ id: MODEL, name: "Example Model" }] },
      fees: { sql: people(", 'amount', w.fee"), kind: "json", money: true, note: "What each model’s fee is", example: [{ id: MODEL, name: "Example Model", amount: 120000 }] },
      updated_at: updated,
    },
  },
  clients: {
    scope: "clients", name: "Clients", one: "client", at: "clients",
    from: "clients t LEFT JOIN client_details d ON d.client_id = t.id AND d.org_id = t.org_id LEFT JOIN client_merges x ON x.from_id = t.id AND x.org_id = t.org_id",
    where: "1",
    fields: {
      id, name: { sql: "t.name", kind: "text", note: "The client’s name", example: "Example Client" },
      status: { sql: "t.status", kind: "text", note: "active or archived", example: "active" },
      merged_into: { sql: "x.into_id", kind: "text", note: "The client this one was merged into, or null", example: null },
      type: { sql: "coalesce(d.type, 'other')", kind: "text", note: "brand, magazine, photographer, production, casting or other", example: "brand" },
      email: { sql: "t.email", kind: "text", note: "The company’s address, or empty", example: "studio@example.com" },
      phone: { sql: "coalesce(d.phone, '')", kind: "text", note: "The company’s number, or empty", example: "020 7946 0000" },
      website: { sql: "coalesce(d.website, '')", kind: "text", note: "Their website, or empty", example: "https://example.com" },
      tags: { sql: "(SELECT json_group_array(tag) FROM (SELECT tag FROM client_tags g WHERE g.client_id = t.id AND g.org_id = t.org_id ORDER BY tag))", kind: "json", note: "A list of tags", example: ["beauty"] },
      updated_at: updated,
    },
  },
  invoices: {
    scope: "money", name: "Invoices and credit notes", one: "invoice", at: "invoices",
    from: "money_documents t LEFT JOIN client_merges x ON x.from_id = t.client_id AND x.org_id = t.org_id",
    where: "t.kind IN ('invoice', 'credit') AND t.state <> 'draft'",
    fields: {
      id, kind: { sql: "(CASE t.kind WHEN 'credit' THEN 'credit_note' ELSE 'invoice' END)", kind: "text", note: "invoice or credit_note", example: "invoice" },
      number: { sql: "(CASE t.kind WHEN 'credit' THEN 'CN-' ELSE 'INV-' END || printf('%04d', t.number))", kind: "text", note: "As it’s printed", example: "INV-0042" },
      status: { sql: "t.state", kind: "text", note: "issued or void. Drafts aren’t here", example: "issued" },
      credits_id: { sql: "t.credits_id", kind: "text", note: "The invoice a credit note is for, or null", example: null },
      client_id: { sql: "coalesce(x.into_id, t.client_id)", kind: "text", note: "The client, or null", example: CLIENT },
      booking_id: { sql: "t.job_id", kind: "text", note: "The booking, or null", example: JOB },
      billed_to: { sql: "t.bill_name", kind: "text", note: "The name on it", example: "Example Client" },
      reference: { sql: "t.reference", kind: "text", note: "Their reference, or empty", example: "PO 1001" },
      issued_on: { sql: "t.issued_on", kind: "day", note: "The day it was issued", example: "2026-06-03" },
      due_on: { sql: "t.due_on", kind: "day", note: "The day it’s due, or null", example: "2026-07-03" },
      currency: { sql: "t.currency", kind: "text", note: "Three letters", example: "GBP" },
      net: { sql: signed("net"), kind: "whole", note: "Before tax. Credit notes are below zero", example: 100000 },
      tax: { sql: signed("tax"), kind: "whole", note: "Tax", example: 20000 },
      total: { sql: signed("total"), kind: "whole", note: "With tax", example: 120000 },
      owed: { sql: "(CASE WHEN t.kind = 'invoice' AND t.state = 'issued' THEN (SELECT i.balance FROM money_invoices i WHERE i.id = t.id) ELSE 0 END)", kind: "whole", note: "Still to be paid", example: 20000 },
      updated_at: updated,
    },
  },
} satisfies Record<string, Part>;
export type PartKey = keyof typeof parts;
export const partKeys = Object.keys(parts) as PartKey[];
export const isPart = (value: string): value is PartKey => Object.hasOwn(parts, value);

/** The fields a key gets. Money is left out of the question to the database, not only out of the answer. */
export const fieldsFor = (part: Part, given: readonly Scope[]) => Object.entries(part.fields).filter(([, field]) => !field.money || given.includes("money"));
export const exampleOf = (part: Part, given: readonly Scope[]) => Object.fromEntries(fieldsFor(part, given).map(([name, field]) => [name, field.example]));
/** Turns one row from the database into what is sent. */
export const shape = (part: Part, given: readonly Scope[], row: Record<string, unknown>) =>
  Object.fromEntries(fieldsFor(part, given).map(([name, { kind }]) => {
    const value = row[name] ?? null;
    return [name, value === null ? null : kind === "json" ? JSON.parse(String(value)) : kind === "time" ? new Date(Number(value)).toISOString() : value];
  }));

export const PAGE = { usual: 50, most: 100 };
export const RATE = { uses: 120, window: 60_000 };
/** The words for what can go wrong, by the code a tool can test for. */
export const problems = {
  bad_request: { status: 400, note: "Something in the address isn’t right. The message says what." },
  no_key: { status: 401, note: "The key is missing, wrong, cancelled or past its last day." },
  not_allowed: { status: 403, note: "The key works but wasn’t given this part." },
  not_found: { status: 404, note: "There is no such address or record in your workspace." },
  read_only: { status: 405, note: "Only GET works. Nothing can be changed this way." },
  too_many: { status: 429, note: `More than ${RATE.uses} requests in a minute. Wait for the seconds in the Retry-After header.` },
  broken: { status: 500, note: "Something went wrong here. Try again later." },
} as const;
export type ProblemCode = keyof typeof problems;

/* A cursor is the last record of a page: when it changed, and its id. */
export const cursorOf = (at: number, last: string) => `${at.toString(36)}.${last}`;
export function readCursor(value: string) {
  const found = value.match(/^([0-9a-z]{1,10})\.([0-9A-Za-z-]{1,64})$/);
  const at = found ? parseInt(found[1], 36) : NaN;
  return found && Number.isSafeInteger(at) ? { at, id: found[2] } : null;
}
/** A moment such as 2026-05-14T09:30:00Z, or a day, which starts at midnight UTC. */
export function readMoment(value: string) {
  if (!/^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d))?$/.test(value)) return null;
  const at = Date.parse(value);
  return Number.isNaN(at) || !new Date(Date.parse(value.slice(0, 10))).toISOString().startsWith(value.slice(0, 10)) ? null : at;
}
