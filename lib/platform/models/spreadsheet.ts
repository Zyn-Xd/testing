import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { writeCsv } from "../clients/csv";
import { type Checked, type Preview, readTable } from "../clients/table";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member, ModelStatus } from "../types";
import { LATEST, rosterWhere } from "./find";
import { MOST_MODELS } from "./profile";
import { type Filters, readDetails, readMeasurements } from "./read";
import { sizes, splitList, todayIn } from "./rules";
import type { DatedMeasurements, Details, Measurements } from "./types";

/* Both directions use these headings, so an exported file can be imported again. */
const columns = {
  name: "Name", status: "Status", email: "Email", phone: "Phone", pronouns: "Pronouns", bornOn: "Date of birth", city: "City", languages: "Languages", tags: "Tags", skills: "Skills", notes: "Notes",
  height: "Height (cm)", chest: "Chest or bust (cm)", waist: "Waist (cm)", hips: "Hips (cm)", inseam: "Inseam (cm)", shoe: "Shoe (EU)", hair: "Hair", eyes: "Eyes", takenOn: "Measured on",
} as const;
type Column = keyof typeof columns;
const otherNames: Record<string, Column> = {
  model: "name", "model name": "name", "full name": "name", "email address": "email", "e-mail": "email", telephone: "phone", "phone number": "phone", mobile: "phone", dob: "bornOn", born: "bornOn", birthday: "bornOn", "base city": "city", base: "city",
  height: "height", chest: "chest", bust: "chest", waist: "waist", hips: "hips", inseam: "inseam", shoe: "shoe", shoes: "shoe", "shoe size": "shoe", "hair colour": "hair", "eye colour": "eyes",
};
const headings = new Map<string, Column>([...Object.entries(otherNames), ...(Object.entries(columns) as [Column, string][]).map(([key, label]): [string, Column] => [label.toLowerCase(), key])]);
const statuses: Record<string, ModelStatus> = { "": "active", active: "active", paused: "paused", archived: "archived" };

type Row = Omit<Details, "tags" | "skills"> & Measurements & { status: ModelStatus; tags: string | null; skills: string | null; takenOn: string | null };

/** The models these filters find, or everyone, with their details and latest measurements. Only for people who can change records, because it has private details. */
export async function exportModels(member: Member, filters: Filters | null) {
  const { where, values, order } = filters ? rosterWhere(member, filters) : { where: "m.org_id = ?", values: [member.org.id], order: "m.name COLLATE NOCASE, m.id" };
  const labels = (kind: string) => `(SELECT group_concat(label, ', ') FROM (SELECT label FROM model_labels l WHERE l.model_id = m.id AND l.org_id = m.org_id AND l.kind = '${kind}' ORDER BY label))`;
  const { results } = await env.DB.prepare(
    `SELECT m.name, m.status, m.email, d.phone, d.pronouns, d.born_on AS bornOn, d.city, d.languages, d.notes, ${labels("tag")} AS tags, ${labels("skill")} AS skills,
      s.height, s.chest, s.waist, s.hips, s.inseam, s.shoe, s.hair, s.eyes, s.taken_on AS takenOn
     FROM models m LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id ${LATEST} WHERE ${where} ORDER BY ${order}`,
  ).bind(...values).all<Row>();
  const keys = Object.keys(columns) as Column[];
  return writeCsv([keys.map((key) => columns[key]), ...results.map((row) => keys.map((key) => (key === "status" ? row.status[0].toUpperCase() + row.status.slice(1) : (row[key] ?? ""))))]);
}

/** "172,5" and "172.5 cm" are both 172.5. Anything else is left as it is, so the check after this explains it. */
const sizeOf = (value = "") => {
  const found = value.match(/^(\d+(?:[.,]\d+)?)\s*(?:cm)?$/i);
  return found ? Number(found[1].replace(",", ".")) : value;
};
/** Spreadsheets like to turn 2001-04-30 into 30/04/2001. Day first, as in the UK; a date that could be read both ways is fine because only this way is used. */
export const dayOf = (value = "") => {
  const found = value.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  return found ? `${found[3]}-${found[2].padStart(2, "0")}-${found[1].padStart(2, "0")}` : value;
};

type Ready = { id: string; status: ModelStatus; details: Details; measurements: DatedMeasurements | null; like: string | null };

/** Reads the file and checks every row, without saving anything. */
async function check({ org }: Member, file: unknown, matched?: unknown) {
  const table = readTable(file, headings, columns, "model", { matched });
  const today = todayIn(org.timezone);
  const { results } = await env.DB.prepare("SELECT name, email FROM models WHERE org_id = ?").bind(org.id).all<{ name: string; email: string }>();
  const known = new Map<string, string>();
  const remember = (name: string, email: string, who: string) => { for (const key of [`name|${name.toLowerCase()}`, email && `email|${email.toLowerCase()}`]) if (key && !known.has(key)) known.set(key, who); };
  for (const model of results) remember(model.name, model.email, model.name);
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
    const status = statuses[(raw.status ?? "").toLowerCase()];
    if (!status) problems.push("The status should be Active, Paused or Archived.");
    const details = attempt(() => readDetails({ ...raw, bornOn: dayOf(raw.bornOn), tags: splitList(raw.tags ?? ""), skills: splitList(raw.skills ?? "") }, today));
    const measured = raw.hair || raw.eyes || sizes.some(({ key }) => raw[key]);
    const measurements = measured ? attempt(() => readMeasurements({ ...Object.fromEntries(sizes.map(({ key }) => [key, sizeOf(raw[key])])), hair: raw.hair, eyes: raw.eyes, takenOn: dayOf(raw.takenOn) || today }, today)) : null;
    const shown = { line, name: raw.name?.slice(0, 120) ?? "", email: raw.email?.slice(0, 200) ?? "", detail: raw.city?.slice(0, 80) ?? "", problems };
    if (problems.length || !details || !status) return { ...shown, like: null };
    const email = details.email && known.get(`email|${details.email.toLowerCase()}`);
    const name = known.get(`name|${details.name.toLowerCase()}`);
    const like = email ? `Same email as ${email}` : name ? `Same name as ${name}` : null;
    remember(details.name, details.email, `${details.name} (line ${line})`);
    ready.push({ id: newId(), status, details, measurements, like });
    return { ...shown, like };
  });
  return { preview: { rows, ignored: table.ignored, noMoney: false, ...table.matching } satisfies Preview, ready };
}

export const previewModels = async (member: Member, file: unknown, matched?: unknown) => (await check(member, file, matched)).preview;

/** Adds every row without a problem. Rows that look like someone already here are only added when asked. */
export async function importModels(member: Member, file: unknown, withLikely: boolean, matched?: unknown) {
  const { preview, ready } = await check(member, file, matched);
  const rows = ready.filter((row) => withLikely || !row.like);
  if (!rows.length) throw new Refuse(400, "There is nothing to add in this file.");
  const { org } = member;
  const count = await env.DB.prepare("SELECT count(*) AS total FROM models WHERE org_id = ?").bind(org.id).first<{ total: number }>();
  if ((count?.total ?? 0) + rows.length > MOST_MODELS) throw new Refuse(409, `A workspace can have up to ${MOST_MODELS} models. You have ${count?.total ?? 0} now.`);
  const now = Date.now();
  const given = (list: unknown[]) => JSON.stringify(list);
  const value = (names: string[]) => names.map((name) => `value->>'${name}'`).join(", ");
  await env.DB.batch([
    // One list for each statement, so a thousand rows take five statements rather than thousands.
    env.DB.prepare(`INSERT INTO models (id, org_id, name, email, status, created_at, updated_at) SELECT value->>'id', ?1, ${value(["name", "email", "status"])}, ?2, ?2 FROM json_each(?3)`).bind(org.id, now, given(rows.map(({ id, status, details }) => ({ id, status, name: details.name, email: details.email })))),
    env.DB.prepare(`INSERT INTO model_details (model_id, org_id, phone, pronouns, born_on, city, languages, notes) SELECT value->>'id', ?1, ${value(["phone", "pronouns", "bornOn", "city", "languages", "notes"])} FROM json_each(?2)`).bind(org.id, given(rows.map(({ id, details: { phone, pronouns, bornOn, city, languages, notes } }) => ({ id, phone, pronouns, bornOn, city, languages, notes })))),
    env.DB.prepare(`INSERT OR IGNORE INTO model_labels (model_id, org_id, kind, label) SELECT value->>'id', ?1, ${value(["kind", "label"])} FROM json_each(?2)`).bind(org.id, given(rows.flatMap(({ id, details }) => [...details.tags.map((label) => ({ id, kind: "tag", label })), ...details.skills.map((label) => ({ id, kind: "skill", label }))]))),
    env.DB.prepare(`INSERT INTO model_measurements (model_id, org_id, taken_on, height, chest, waist, hips, inseam, shoe, hair, eyes) SELECT value->>'id', ?1, ${value(["takenOn", "height", "chest", "waist", "hips", "inseam", "shoe", "hair", "eyes"])} FROM json_each(?2)`).bind(org.id, given(rows.flatMap(({ id, measurements }) => (measurements ? [{ id, ...measurements }] : [])))),
    logged(member, "imported from a spreadsheet", `${rows.length} ${rows.length === 1 ? "model" : "models"}`),
  ]);
  return { added: rows.length, left: preview.rows.length - rows.length };
}
