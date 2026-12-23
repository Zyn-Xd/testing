import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import type { Input } from "../input";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { ClientStatus, Member } from "../types";
import { roomFor } from "./changes";
import { readCsv, writeCsv } from "./csv";
import { billingFields, type ClientInput, clientFields, contactFields, type ContactInput } from "./input";
import { matchKeys } from "./match";
import { allClients } from "./queries";
import { type Billing, clientTypes, typeKeys } from "./types";

export const MOST_ROWS = 1000;
const MOST_LETTERS = 500_000;
const typeOf = (label: string) => typeKeys.find((key) => [key, clientTypes[key].toLowerCase()].includes(label.toLowerCase()));

/* Both directions use these headings, so an exported file can be imported again. */
const columns = {
  name: "Name", type: "Type", email: "Email", phone: "Phone", website: "Website", tags: "Tags", source: "Source", notes: "Notes",
  contact_name: "Main contact", contact_role: "Contact job", contact_email: "Contact email", contact_phone: "Contact phone",
  address: "Billing address", tax_number: "Tax number", terms_days: "Payment terms (days)",
  status: "Status",
} as const;
type Column = keyof typeof columns;
const money: Column[] = ["address", "tax_number", "terms_days"];
const otherNames: Record<string, Column> = { client: "name", "client name": "name", company: "name", "company name": "name", "email address": "email", "e-mail": "email", telephone: "phone", "phone number": "phone", web: "website", contact: "contact_name", "contact name": "contact_name", "payment terms": "terms_days", "vat number": "tax_number" };
const headings = new Map([...Object.entries(otherNames), ...(Object.entries(columns) as [Column, string][]).map(([key, label]): [string, Column] => [label.toLowerCase(), key])]);

export async function exportCsv({ org, role }: Member) {
  const withMoney = can(role, "money");
  const [clients, tags, contacts, billing] = await Promise.all([
    allClients(org.id),
    env.DB.prepare("SELECT client_id, group_concat(tag, ', ') AS tags FROM client_tags WHERE org_id = ? GROUP BY client_id").bind(org.id).all<{ client_id: string; tags: string }>(),
    env.DB.prepare("SELECT client_id, name, role, email, phone FROM client_contacts WHERE org_id = ? AND main = 1").bind(org.id).all<ContactInput & { client_id: string }>(),
    withMoney ? env.DB.prepare("SELECT client_id, address, tax_number, terms_days FROM client_billing WHERE org_id = ?").bind(org.id).all<Billing & { client_id: string }>() : { results: [] },
  ]);
  const byClient = <T extends { client_id: string }>(rows: T[]) => new Map(rows.map((row) => [row.client_id, row]));
  const [tagsBy, contactBy, billingBy] = [byClient(tags.results), byClient(contacts.results), byClient(billing.results)];
  const shown = (Object.keys(columns) as Column[]).filter((key) => withMoney || !money.includes(key));
  const rows = clients.map((client) => {
    const contact = contactBy.get(client.id);
    const bill = billingBy.get(client.id);
    const values: Record<Column, string | number> = {
      name: client.name, type: clientTypes[client.type], email: client.email, phone: client.phone, website: client.website, tags: tagsBy.get(client.id)?.tags ?? "", source: client.source, notes: client.notes,
      contact_name: contact?.name ?? "", contact_role: contact?.role ?? "", contact_email: contact?.email ?? "", contact_phone: contact?.phone ?? "",
      address: bill?.address ?? "", tax_number: bill?.tax_number ?? "", terms_days: bill?.terms_days ?? "",
      status: client.status === "active" ? "Active" : "Archived",
    };
    return shown.map((key) => values[key]);
  });
  return writeCsv([shown.map((key) => columns[key]), ...rows]);
}

type Row = { client: ClientInput; status: ClientStatus; contact: ContactInput | null; billing: Billing | null };
export type Checked = { line: number; name: string; email: string; type: string; problems: string[]; like: string | null };
export type Preview = { rows: Checked[]; ignored: string[]; noMoney: boolean };

/** Reads the file and checks every row, without saving anything. */
async function check({ org, role }: Member, file: unknown) {
  if (typeof file !== "string" || !file.trim()) throw new Refuse(400, "The file is empty.");
  if (file.length > MOST_LETTERS) throw new Refuse(413, "The file is too big. Split it and import the parts one at a time.");
  const lines = readCsv(file);
  if (!lines) throw new Refuse(400, "The file has an opening quote mark that is never closed.");
  const [top, ...body] = lines;
  if (!body.length) throw new Refuse(400, "The file needs a first line of headings and at least one client under it.");
  if (body.length > MOST_ROWS) throw new Refuse(400, `The file has ${body.length} rows. Import up to ${MOST_ROWS} at a time.`);

  const found = top.cells.map((heading) => headings.get(heading.toLowerCase()));
  if (!found.includes("name")) throw new Refuse(400, "The file needs a column called Name.");
  const twice = found.find((key, i) => key && found.indexOf(key) !== i);
  if (twice) throw new Refuse(400, `The file has two columns for ${columns[twice]}. Take one out.`);
  const mayMoney = can(role, "money");

  // Existing clients and earlier rows, by each thing that could show they are the same.
  const known = new Map<string, string>();
  const remember = (keys: [string, string][], who: string) => keys.forEach(([reason, key]) => { if (!known.has(`${reason}|${key}`)) known.set(`${reason}|${key}`, who); });
  for (const client of await allClients(org.id)) remember(matchKeys(client), client.name);

  const ready: (Row & { like: string | null })[] = [];
  const rows = body.map(({ line, cells }): Checked => {
    const raw = Object.fromEntries(found.flatMap((key, i) => (key ? [[key, cells[i] ?? ""]] : []))) as Partial<Record<Column, string>>;
    const problems: string[] = [];
    const read = <T extends Record<string, (value: unknown) => unknown>>(fields: T, input: Input) =>
      Object.fromEntries(Object.entries(fields).map(([key, reader]) => {
        try {
          return [key, reader(input[key])];
        } catch (error) {
          if (!(error instanceof Refuse)) throw error;
          problems.push(error.message);
          return [key, null];
        }
      })) as { [K in keyof T]: ReturnType<T[K]> };

    if (cells.slice(found.length).some(Boolean)) problems.push("This row has more columns than there are headings.");
    const type = raw.type ? typeOf(raw.type) : "other";
    if (!type) problems.push(`“${raw.type?.slice(0, 40)}” isn’t a type we know.`);
    const status = (raw.status || "active").toLowerCase();
    if (status !== "active" && status !== "archived") problems.push("The status should be Active or Archived.");
    const client = read(clientFields, { ...raw, type: type ?? "other" });
    const hasContact = raw.contact_name || raw.contact_role || raw.contact_email || raw.contact_phone;
    const contact = hasContact ? read(contactFields, { name: raw.contact_name, role: raw.contact_role, email: raw.contact_email, phone: raw.contact_phone }) : null;
    const terms = raw.terms_days && (/^\d{1,3}$/.test(raw.terms_days) ? Number(raw.terms_days) : raw.terms_days);
    const billing = mayMoney && (raw.address || raw.tax_number || raw.terms_days) ? read(billingFields, { ...raw, terms_days: terms }) : null;

    const shown = { line, name: raw.name?.slice(0, 120) ?? "", email: raw.email?.slice(0, 200) ?? "", type: clientTypes[type ?? "other"], problems };
    if (problems.length || (status !== "active" && status !== "archived")) return { ...shown, like: null };
    const keys = matchKeys(client);
    const match = keys.find(([reason, key]) => known.has(`${reason}|${key}`));
    const why = match ? `${match[0]} as ${known.get(match.join("|"))}` : null;
    remember(keys, `${client.name} (line ${line})`);
    ready.push({ client, status, contact, billing, like: why });
    return { ...shown, like: why };
  });
  const preview: Preview = { rows, ignored: top.cells.filter((heading, i) => heading && !found[i]).map((heading) => heading.slice(0, 60)), noMoney: !mayMoney && money.some((key) => found.includes(key)) };
  return { preview, ready };
}

export const previewImport = async (member: Member, file: unknown) => (await check(member, file)).preview;

/** Adds every row without a problem. Rows that look like someone already here are only added when asked. */
export async function importCsv(member: Member, file: unknown, withLikely: boolean) {
  const { preview, ready } = await check(member, file);
  const rows = ready.filter((row) => withLikely || !row.like).map((row) => ({ ...row, id: newId(), contactId: newId() }));
  if (!rows.length) throw new Refuse(400, "There is nothing to add in this file.");
  const { org } = member;
  await roomFor(org.id, rows.length);
  const now = Date.now(); // Each row is a millisecond after the one above, so the list keeps the file's order.
  const from = (list: unknown[]) => JSON.stringify(list);
  const contacts = rows.flatMap(({ id, contactId, contact }) => (contact ? [{ ...contact, id: contactId, client: id }] : []));
  await env.DB.batch([
    // One list for each statement, so a thousand rows take six statements rather than thousands.
    env.DB.prepare("INSERT INTO clients (id, org_id, name, email, status, created_at, updated_at) SELECT value->>'id', ?1, value->>'name', value->>'email', value->>'status', ?2 + key, ?2 FROM json_each(?3)").bind(org.id, now, from(rows.map(({ id, client, status }) => ({ id, name: client.name, email: client.email, status })))),
    env.DB.prepare("INSERT INTO client_details (client_id, org_id, type, website, phone, source, notes) SELECT value->>'id', ?1, value->>'type', value->>'website', value->>'phone', value->>'source', value->>'notes' FROM json_each(?2)").bind(org.id, from(rows.map(({ id, client }) => ({ id, type: client.type, website: client.website, phone: client.phone, source: client.source, notes: client.notes })))),
    env.DB.prepare("INSERT INTO client_tags (client_id, org_id, tag) SELECT value->>'id', ?1, value->>'tag' FROM json_each(?2)").bind(org.id, from(rows.flatMap(({ id, client }) => client.tags.map((tag) => ({ id, tag }))))),
    env.DB.prepare("INSERT INTO client_contacts (id, org_id, client_id, name, role, email, phone, main, created_at) SELECT value->>'id', ?1, value->>'client', value->>'name', value->>'role', value->>'email', value->>'phone', 1, ?2 FROM json_each(?3)").bind(org.id, now, from(contacts)),
    env.DB.prepare("INSERT INTO client_billing (client_id, org_id, address, tax_number, terms_days) SELECT value->>'id', ?1, value->>'address', value->>'tax_number', value->>'terms_days' FROM json_each(?2)").bind(org.id, from(rows.flatMap(({ id, billing }) => (billing ? [{ ...billing, id }] : [])))),
    logged(member, "imported from a spreadsheet", `${rows.length} ${rows.length === 1 ? "client" : "clients"}`),
  ]);
  return { added: rows.length, left: preview.rows.length - rows.length };
}
