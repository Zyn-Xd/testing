import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { nameKey } from "../clients/match";
import { type Checked, type Preview, readTable } from "../clients/table";
import { dayOf } from "../models/spreadsheet";
import { readMoney } from "../money";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import { save } from "../team/save";
import type { JobStatus, Member } from "../types";
import { datesText, todayIn } from "./days";
import { MOST, readBooking } from "./input";
import { statuses, statusNames } from "./status";
import type { BookingFields } from "./types";

/* The headings the bookings spreadsheet is downloaded with work here too. */
const columns = { title: "Booking", status: "Status", starts_on: "First day", ends_on: "Last day", client: "Client", models: "Models", location: "Location", call_time: "Call time", fee: "Fee", notes: "Private notes" } as const;
type Column = keyof typeof columns;
const otherNames: Record<string, Column> = {
  title: "title", name: "title", job: "title", shoot: "title", "booking name": "title", date: "starts_on", start: "starts_on", "start date": "starts_on", starts: "starts_on", from: "starts_on", end: "ends_on", "end date": "ends_on", ends: "ends_on", to: "ends_on",
  customer: "client", "client name": "client", model: "models", talent: "models", place: "location", address: "location", call: "call_time", time: "call_time", fees: "fee", amount: "fee", rate: "fee", notes: "notes",
};
const headings = new Map<string, Column>([...Object.entries(otherNames), ...(Object.entries(columns) as [Column, string][]).map(([key, label]): [string, Column] => [label.toLowerCase(), key])]);

type Ready = { id: string; fields: BookingFields; status: JobStatus; models: string[]; fee: number; like: string | null };
type Known = { id: string; name: string; status: string };
type Span = { model: string; title: string; from: string; to: string };
const settled = (status: JobStatus) => status === "confirmed" || status === "done";

/** Finds records by the name written in the file. Two with one name can't be told apart, so neither is guessed. */
function finder(rows: Known[], key: (name: string) => string) {
  const by = new Map<string, Known[]>();
  for (const row of rows) by.set(key(row.name), [...(by.get(key(row.name)) ?? []), row]);
  return (name: string, past: boolean, what: string): string | Error => {
    const found = by.get(key(name)) ?? [];
    const usable = found.filter((row) => row.status !== "archived" || past);
    const short = name.slice(0, 60);
    if (usable.length === 1) return usable[0].id;
    if (usable.length > 1) return new Error(`There are ${usable.length} ${what}s called ${short}, so add this booking by hand.`);
    return new Error(found.length ? `${short} is archived.` : `There is no ${what} called ${short}. Add them first.`);
  };
}

/** Reads the file and checks every row, without saving anything. */
async function check({ org, role }: Member, file: unknown, matched: unknown) {
  const mayMoney = can(role, "money");
  const table = readTable(file, headings, columns, "booking", { must: "title", matched, hidden: mayMoney ? [] : ["fee"] });
  const today = todayIn(org.timezone);
  const days = [...new Set(table.rows.map(({ raw }) => dayOf(raw.starts_on)))].filter(Boolean);
  const [clients, models, near, busy] = await env.DB.batch<Record<string, string | null>>([
    env.DB.prepare("SELECT id, name, status FROM clients WHERE org_id = ? AND id NOT IN (SELECT from_id FROM client_merges WHERE org_id = ?)").bind(org.id, org.id),
    env.DB.prepare("SELECT id, name, status FROM models WHERE org_id = ?").bind(org.id),
    env.DB.prepare("SELECT title, starts_on FROM jobs WHERE org_id = ? AND (starts_on IS NULL OR starts_on IN (SELECT value FROM json_each(?)))").bind(org.id, JSON.stringify(days)),
    env.DB.prepare("SELECT w.model_id AS model, j.title, j.starts_on AS \"from\", coalesce(j.ends_on, j.starts_on) AS \"to\" FROM jobs j JOIN job_models w ON w.job_id = j.id AND w.org_id = j.org_id WHERE j.org_id = ? AND j.status IN ('confirmed', 'done') AND coalesce(j.ends_on, j.starts_on) >= ?").bind(org.id, days.toSorted()[0] ?? "9999"),
  ]);
  const [findClient, findModel] = [finder(clients.results as Known[], nameKey), finder(models.results as Known[], (name) => name.trim().toLowerCase())];
  const modelNames = new Map((models.results as Known[]).map(({ id, name }) => [id, name]));
  const same = (title: string, day: string | null) => `${title.trim().toLowerCase()}|${day ?? ""}`;
  const known = new Map(near.results.map((job) => [same(job.title!, job.starts_on), "a booking you already have"]));
  const taken = new Map<string, Span[]>();
  const take = (span: Span) => taken.set(span.model, [...(taken.get(span.model) ?? []), span]);
  (busy.results as Span[]).forEach(take);

  const ready: Ready[] = [];
  const rows = table.rows.map(({ line, raw, problems }): Checked => {
    const attempt = <T,>(read: () => T) => {
      try {
        return read();
      } catch (error) {
        if (!(error instanceof Refuse)) throw error;
        problems.push(error.message);
        return null;
      }
    };
    const word = (raw.status ?? "").toLowerCase();
    const status = word ? statuses.find((key) => key === word || statusNames[key].toLowerCase() === word) : "enquiry";
    if (word.startsWith("option")) problems.push("Options can’t come from a file, because their order matters. Write Enquiry, then place them on the booking.");
    else if (!status) problems.push(`“${raw.status!.slice(0, 40)}” isn’t a status. Use Enquiry, Confirmed, Done or Cancelled.`);
    const past = status === "done" || status === "cancelled";
    const time = raw.call_time?.replace(/^(\d):/, "0$1:");
    const fields = attempt(() => readBooking({ title: raw.title, starts_on: dayOf(raw.starts_on), ends_on: dayOf(raw.ends_on), location: raw.location, call_time: time, notes: raw.notes }));
    const found = (result: string | Error) => { if (typeof result === "string") return result; problems.push(result.message); return null; };
    if (fields && raw.client) fields.client_id = found(findClient(raw.client, past, "client"));
    const names = [...new Map((raw.models ?? "").split(/[,;\n]/).map((name) => name.trim()).filter(Boolean).map((name) => [name.toLowerCase(), name])).values()];
    if (names.length > MOST.models) problems.push(`A booking can have up to ${MOST.models} models.`);
    const people = names.slice(0, MOST.models).flatMap((name) => found(findModel(name, past, "model")) ?? []);
    const fee = mayMoney && raw.fee ? readMoney(raw.fee) : 0;
    if (fee === null) problems.push("The fee can’t be read. Use figures like 250 or 250.00.");
    else if (fee && names.length !== 1) problems.push(names.length ? "The fee is for several models. Take it out here and add each one’s fee on the booking." : "A fee needs a model.");
    if (fields && status && settled(status)) {
      if (!fields.starts_on || !names.length) problems.push(`A ${statusNames[status].toLowerCase()} booking needs a first day and a model.`);
      if (status === "done" && fields.ends_on && fields.ends_on > today) problems.push("It can’t be done before its last day.");
    }
    const like = fields && known.get(same(fields.title, fields.starts_on));
    if (fields?.starts_on && status && settled(status) && !problems.length) {
      for (const id of people) {
        const clash = taken.get(id)?.find((span) => span.from <= fields.ends_on! && span.to >= fields.starts_on!);
        if (clash) problems.push(`${like ? `This looks like ${like}. ` : ""}${modelNames.get(id)} is already confirmed for “${clash.title}” on ${datesText(clash.from, clash.to)}.`);
      }
    }
    const shown = { line, name: raw.title?.slice(0, 120) ?? "", email: names.join(", ").slice(0, 200), detail: fields ? datesText(fields.starts_on, fields.ends_on) : "", problems };
    if (problems.length || !fields || !status) return { ...shown, like: null };
    const why = like ? `Same name and first day as ${like}` : null;
    if (!like) {
      known.set(same(fields.title, fields.starts_on), `line ${line}`);
      if (settled(status)) for (const id of people) take({ model: id, title: fields.title, from: fields.starts_on!, to: fields.ends_on! });
    }
    ready.push({ id: newId(), fields, status, models: people, fee: fee ?? 0, like: why });
    return { ...shown, like: why };
  });
  return { preview: { rows, ignored: table.ignored, noMoney: !mayMoney && table.found.includes("fee"), ...table.matching } satisfies Preview, ready };
}

export const previewBookings = async (member: Member, file: unknown, matched: unknown) => (await check(member, file, matched)).preview;

/** Adds every row without a problem, all of them or none. Nobody is told: these are mostly bookings from before. */
export async function importBookings(member: Member, file: unknown, withLikely: boolean, matched: unknown) {
  const { preview, ready } = await check(member, file, matched);
  const rows = ready.filter((row) => withLikely || !row.like);
  if (!rows.length) throw new Refuse(400, "There is nothing to add in this file.");
  const { org, user } = member;
  const now = Date.now();
  const list = JSON.stringify(rows.map(({ id, status, fields }) => ({ id, status, ...fields })));
  await save([
    env.DB.prepare("INSERT INTO jobs (id, org_id, client_id, title, status, starts_on, ends_on, created_at, updated_at) SELECT value->>'id', ?1, (SELECT c.id FROM clients c WHERE c.id = value->>'client_id' AND c.org_id = ?1), value->>'title', value->>'status', value->>'starts_on', value->>'ends_on', ?2 + key, ?2 + key FROM json_each(?3)").bind(org.id, now, list),
    env.DB.prepare("INSERT INTO booking_details (job_id, org_id, location, call_time, notes) SELECT value->>'id', ?1, value->>'location', value->>'call_time', value->>'notes' FROM json_each(?2)").bind(org.id, list),
    env.DB.prepare("INSERT INTO job_models (job_id, model_id, org_id, fee) SELECT value->>'job', m.id, m.org_id, value->>'fee' FROM json_each(?2) JOIN models m ON m.id = value->>'model' AND m.org_id = ?1").bind(org.id, JSON.stringify(rows.flatMap(({ id, models, fee }) => models.map((model) => ({ job: id, model, fee }))))),
    env.DB.prepare("INSERT INTO booking_history (id, org_id, job_id, user_id, action, created_at) SELECT lower(hex(randomblob(16))), ?1, value->>'id', ?2, 'Imported from a spreadsheet', ?3 FROM json_each(?4)").bind(org.id, user.id, now, list),
    // Someone may have confirmed one of these models since the file was checked. Then none of it is saved.
    env.DB.prepare(
      `INSERT INTO team_guard (ok) SELECT 0 WHERE EXISTS (
        SELECT 1 FROM json_each(?2) n JOIN jobs j ON j.id = n.value->>'id' AND j.org_id = ?1 AND j.status IN ('confirmed', 'done')
        LEFT JOIN job_models mine ON mine.job_id = j.id LEFT JOIN job_models theirs ON theirs.org_id = mine.org_id AND theirs.model_id = mine.model_id AND theirs.job_id <> j.id
        LEFT JOIN jobs o ON o.id = theirs.job_id AND o.status IN ('confirmed', 'done') AND o.starts_on <= coalesce(j.ends_on, j.starts_on) AND coalesce(o.ends_on, o.starts_on) >= j.starts_on
        WHERE mine.model_id IS NULL OR o.id IS NOT NULL)`,
    ).bind(org.id, list),
    logged(member, "imported from a spreadsheet", `${rows.length} ${rows.length === 1 ? "booking" : "bookings"}`),
  ], "Nothing was added, because two confirmed bookings would have the same model on the same day. Choose the file again to see which.");
  return { added: rows.length, left: preview.rows.length - rows.length };
}
