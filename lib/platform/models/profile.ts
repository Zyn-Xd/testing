import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member, ModelStatus } from "../types";
import { COVER } from "./find";
import { adultIfBornBy, todayIn } from "./rules";
import type { DatedMeasurements, Details, ModelDate, Photo, Profile } from "./types";

export const MOST_MODELS = 1000; // As many as the shared pickers list.

type Row = Omit<Profile, "minor" | "tags" | "skills" | "private" | "measurements" | "photos" | "dates" | "bookings"> & { email: string; phone: string; bornOn: string | null; notes: string };

/** Everything about one model that this member may see. */
export async function getProfile({ org, role }: Member, id: string): Promise<Profile> {
  const today = todayIn(org.timezone);
  const about = (sql: string, ...more: unknown[]) => env.DB.prepare(sql).bind(id, org.id, ...more);
  const [models, labels, measurements, photos, dates, bookings] = await env.DB.batch<unknown>([
    about(
      `SELECT m.id, m.name, m.status, m.email, m.branch_id AS branchId, ${COVER} AS coverId, coalesce(d.pronouns, '') AS pronouns, coalesce(d.city, '') AS city, coalesce(d.languages, '') AS languages,
       coalesce(d.phone, '') AS phone, d.born_on AS bornOn, coalesce(d.notes, '') AS notes
       FROM models m LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id WHERE m.id = ? AND m.org_id = ?`,
    ),
    about("SELECT kind, label FROM model_labels WHERE model_id = ? AND org_id = ? ORDER BY label"),
    about("SELECT taken_on AS takenOn, height, chest, waist, hips, inseam, shoe, hair, eyes FROM model_measurements WHERE model_id = ? AND org_id = ? ORDER BY taken_on DESC LIMIT 50"),
    about("SELECT id, book, on_card AS onCard FROM model_photos WHERE model_id = ? AND org_id = ? ORDER BY book DESC, position, created_at"),
    about("SELECT id, kind, starts_on AS startsOn, ends_on AS endsOn, note FROM model_dates WHERE model_id = ? AND org_id = ? AND ends_on >= ? ORDER BY starts_on LIMIT 200", today),
    about(
      `SELECT j.id, j.title, j.starts_on AS startsOn, coalesce(j.ends_on, j.starts_on) AS endsOn FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id
       WHERE jm.model_id = ? AND jm.org_id = ? AND j.status = 'confirmed' AND coalesce(j.ends_on, j.starts_on) >= ? ORDER BY j.starts_on LIMIT 50`,
      today,
    ),
  ]);
  const row = models.results[0] as Row | undefined;
  if (!row) throw new Refuse(404, "That model doesn’t exist.");
  const { email, phone, bornOn, notes, ...open } = row;
  const canWrite = can(role, "write");
  const of = (kind: string) => (labels.results as { kind: string; label: string }[]).filter((l) => l.kind === kind).map((l) => l.label);
  return {
    ...open,
    minor: bornOn !== null && bornOn > adultIfBornBy(today),
    tags: of("tag"),
    skills: of("skill"),
    private: canWrite ? { email, phone, bornOn, notes } : null,
    measurements: measurements.results as DatedMeasurements[],
    photos: photos.results as Photo[],
    // A reason can be a private matter, such as an operation.
    dates: (dates.results as ModelDate[]).map((d) => (canWrite || d.kind === "travel" ? d : { ...d, note: null })),
    bookings: bookings.results as Profile["bookings"],
  };
}

/** Only what the model form changes, so new photos or dates don’t stop someone saving. */
export const editable = ({ name, pronouns, city, languages, tags, skills, private: own }: Profile) => ({ name, pronouns, city, languages, tags, skills, ...own });

const saveDetails = (orgId: string, id: string, d: Details) => [
  env.DB.prepare(
    `INSERT INTO model_details (model_id, org_id, phone, pronouns, born_on, city, languages, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (model_id) DO UPDATE SET phone = excluded.phone, pronouns = excluded.pronouns, born_on = excluded.born_on, city = excluded.city, languages = excluded.languages, notes = excluded.notes`,
  ).bind(id, orgId, d.phone, d.pronouns, d.bornOn, d.city, d.languages, d.notes),
  env.DB.prepare("DELETE FROM model_labels WHERE model_id = ? AND org_id = ?").bind(id, orgId),
  ...([["tag", d.tags], ["skill", d.skills]] as const).map(([kind, list]) =>
    env.DB.prepare("INSERT OR IGNORE INTO model_labels (model_id, org_id, kind, label) SELECT ?, ?, ?, value FROM json_each(?)").bind(id, orgId, kind, JSON.stringify(list)),
  ),
];

export async function addModel(member: Member, details: Details) {
  const orgId = member.org.id;
  const count = await env.DB.prepare("SELECT count(*) AS total FROM models WHERE org_id = ?").bind(orgId).first<{ total: number }>();
  if ((count?.total ?? 0) >= MOST_MODELS) throw new Refuse(409, `A workspace can have up to ${MOST_MODELS} models.`);
  const id = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO models (id, org_id, name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, orgId, details.name, details.email, now, now),
    ...saveDetails(orgId, id, details),
    logged(member, "added the model", details.name, id),
  ]);
  return id;
}

export async function changeModel(member: Member, id: string, details: Details) {
  await getCore("models", member.org.id, id);
  await env.DB.batch([
    env.DB.prepare("UPDATE models SET name = ?, email = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(details.name, details.email, Date.now(), id, member.org.id),
    ...saveDetails(member.org.id, id, details),
    logged(member, "changed the details of", details.name, id),
  ]);
}

const actions: Record<ModelStatus, string> = { active: "made active", paused: "paused", archived: "archived" };
export async function changeStatus(member: Member, id: string, status: ModelStatus) {
  const model = await getCore("models", member.org.id, id);
  if (model.status === status) return;
  await env.DB.batch([
    env.DB.prepare("UPDATE models SET status = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(status, Date.now(), id, member.org.id),
    logged(member, actions[status], model.name, id),
  ]);
}
