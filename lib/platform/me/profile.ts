import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { email, type Input, text } from "../input";
import type { PhotoFile, PhotoSize } from "../models/photos";
import { readMeasurements } from "../models/read";
import type { DatedMeasurements, Photo } from "../models/types";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { AccountVisit } from "./visit";

/* What a model sees of their own record, and what they can offer to change. Nothing here changes the record: the agency's answer does, in lib/platform/models/updates.ts. */

export const MOST_OFFERS = 20;
/** The details a model can ask to change. Their name and date of birth are for the agency, because contracts and age rules rest on them. */
export const ownFields = { email: "Email", phone: "Phone", pronouns: "Pronouns", city: "Base city", languages: "Languages" } as const;
export type OwnField = keyof typeof ownFields;
export type OwnDetails = Record<OwnField, string>;
export type Offer = { id: string; note: string; created_at: number };

export async function ownProfile({ org_id, model_id }: AccountVisit) {
  const about = (sql: string) => env.DB.prepare(sql).bind(model_id, org_id);
  const [details, measurements, photos, offers, updates] = await env.DB.batch<unknown>([
    about("SELECT m.email, coalesce(d.phone, '') AS phone, coalesce(d.pronouns, '') AS pronouns, coalesce(d.city, '') AS city, coalesce(d.languages, '') AS languages FROM models m LEFT JOIN model_details d ON d.model_id = m.id WHERE m.id = ? AND m.org_id = ?"),
    about("SELECT taken_on AS takenOn, height, chest, waist, hips, inseam, shoe, hair, eyes FROM model_measurements WHERE model_id = ? AND org_id = ? ORDER BY taken_on DESC LIMIT 1"),
    about("SELECT id, book FROM model_photos WHERE model_id = ? AND org_id = ? ORDER BY book DESC, position, created_at"),
    about("SELECT id, note, created_at FROM model_offers WHERE model_id = ? AND org_id = ? ORDER BY created_at, id"),
    about("SELECT kind, changes FROM model_updates WHERE model_id = ? AND org_id = ?"),
  ]);
  const waiting = (kind: string) => (updates.results as { kind: string; changes: string }[]).find((row) => row.kind === kind)?.changes;
  const [asked, sizes] = [waiting("details"), waiting("measurements")];
  return {
    details: details.results[0] as OwnDetails,
    measurements: (measurements.results[0] ?? null) as DatedMeasurements | null,
    photos: photos.results as Photo[],
    offers: offers.results as Offer[],
    asked: asked ? (JSON.parse(asked) as Partial<OwnDetails>) : null,
    sizes: sizes ? (JSON.parse(sizes) as DatedMeasurements) : null,
  };
}

const tell = (visit: AccountVisit, words: string) => notify(visit.org_id, { to: "write", text: `${visit.name} ${words}`, path: "models/updates" });
const keep = ({ org_id, model_id }: AccountVisit, kind: "details" | "measurements", changes: unknown) =>
  env.DB.prepare("INSERT INTO model_updates (id, org_id, model_id, kind, changes, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (model_id, kind) DO UPDATE SET id = excluded.id, changes = excluded.changes, created_at = excluded.created_at")
    .bind(newId(), org_id, model_id, kind, JSON.stringify(changes), Date.now());

export async function askForDetails(visit: AccountVisit, input: Input) {
  const { details } = await ownProfile(visit);
  const wanted: OwnDetails = {
    email: email(input.email, "The email address", false),
    phone: text(input.phone, "The phone number", 40, false),
    pronouns: text(input.pronouns, "The pronouns", 40, false),
    city: text(input.city, "The base city", 80, false),
    languages: text(input.languages, "The list of languages", 200, false),
  };
  const changes = Object.fromEntries(Object.entries(wanted).filter(([name, value]) => value !== details[name as OwnField]));
  if (!Object.keys(changes).length) throw new Refuse(400, "Nothing is different from what your agency has.");
  await env.DB.batch([keep(visit, "details", changes), tell(visit, "asks you to change their details.")]);
}

export async function sendMeasurements(visit: AccountVisit, input: Input) {
  await env.DB.batch([keep(visit, "measurements", readMeasurements(input, visit.today)), tell(visit, "sent you new measurements.")]);
}

export async function takeBackUpdate({ org_id, model_id }: AccountVisit, kind: "details" | "measurements") {
  const gone = await env.DB.prepare("DELETE FROM model_updates WHERE model_id = ? AND org_id = ? AND kind = ? RETURNING id").bind(model_id, org_id, kind).first();
  if (!gone) throw new Refuse(409, "Your agency has answered this already. Reload the page.");
}

export async function offerPhoto(visit: AccountVisit, note: unknown, files: Record<PhotoSize, PhotoFile>) {
  const id = newId();
  const save = (size: PhotoSize) => env.DB.prepare("INSERT INTO model_offer_files (offer_id, org_id, size, type, body) SELECT id, org_id, ?, ?, ? FROM model_offers WHERE id = ?").bind(size, files[size].type, files[size].body, id);
  const [made] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO model_offers (id, org_id, model_id, note, created_at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT count(*) FROM model_offers WHERE model_id = ?3) < ${MOST_OFFERS} RETURNING id`)
      .bind(id, visit.org_id, visit.model_id, text(note, "The note", 200, false), Date.now()),
    save("big"),
    save("small"),
  ]);
  if (!made.results.length) throw new Refuse(409, `${MOST_OFFERS} photos are waiting for your agency already. Take one back, or wait for an answer.`);
  return id;
}
/** Tells the agency once for a whole set of photos. */
export const tellOfPhotos = (visit: AccountVisit) => tell(visit, "sent you new photos.").run();

export async function takeBackPhoto({ org_id, model_id }: AccountVisit, id: string) {
  const gone = await env.DB.prepare("DELETE FROM model_offers WHERE id = ? AND model_id = ? AND org_id = ? RETURNING id").bind(id, model_id, org_id).first();
  if (!gone) throw new Refuse(404, "Only photos that are still waiting can be taken back.");
}

/** One of their own pictures: in their books, or waiting for an answer. */
export const ownPicture = ({ org_id, model_id }: AccountVisit, id: string, size: PhotoSize) =>
  env.DB.prepare(
    `SELECT f.type, f.body FROM model_photo_files f JOIN model_photos p ON p.id = f.photo_id WHERE p.id = ?1 AND p.model_id = ?2 AND p.org_id = ?3 AND f.size = ?4
     UNION ALL SELECT f.type, f.body FROM model_offer_files f JOIN model_offers p ON p.id = f.offer_id WHERE p.id = ?1 AND p.model_id = ?2 AND p.org_id = ?3 AND f.size = ?4 LIMIT 1`,
  ).bind(id, model_id, org_id, size).first<PhotoFile>();
