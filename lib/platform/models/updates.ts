import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import { shortDay } from "../bookings/days";
import { loggedIfChanged } from "../castings/save";
import { type Input, oneOf, text } from "../input";
import { tellModel } from "../me/news";
import { type OwnDetails, type OwnField, ownFields } from "../me/profile";
import type { Member } from "../types";
import type { PhotoFile, PhotoSize } from "./photos";
import { books, MOST_PHOTOS, sizes } from "./rules";
import type { DatedMeasurements } from "./types";

/* What models sent from their own accounts, and the agency's answers. */

export type OfferRow = { id: string; model_id: string; model: string; note: string; created_at: number };
/** `lines` is what would change: the name of it, how it is now, and how it would be. */
export type UpdateRow = { id: string; model_id: string; model: string; kind: "details" | "measurements"; created_at: number; lines: { name: string; now: string; next: string }[] };
const ROWS = 100;

export async function waitingUpdates(orgId: string) {
  const [offers, updates] = await env.DB.batch<unknown>([
    env.DB.prepare(`SELECT x.id, x.model_id, m.name AS model, x.note, x.created_at FROM model_offers x JOIN models m ON m.id = x.model_id WHERE x.org_id = ? ORDER BY m.name, x.model_id, x.created_at, x.id LIMIT ${ROWS}`).bind(orgId),
    env.DB.prepare(
      `SELECT x.id, x.model_id, m.name AS model, x.kind, x.changes, x.created_at, m.email, coalesce(d.phone, '') AS phone, coalesce(d.pronouns, '') AS pronouns, coalesce(d.city, '') AS city, coalesce(d.languages, '') AS languages,
       (SELECT json_object('takenOn', s.taken_on, 'height', s.height, 'chest', s.chest, 'waist', s.waist, 'hips', s.hips, 'inseam', s.inseam, 'shoe', s.shoe, 'hair', s.hair, 'eyes', s.eyes) FROM model_measurements s WHERE s.model_id = m.id ORDER BY s.taken_on DESC LIMIT 1) AS latest
       FROM model_updates x JOIN models m ON m.id = x.model_id LEFT JOIN model_details d ON d.model_id = m.id WHERE x.org_id = ? ORDER BY x.created_at, x.id LIMIT ${ROWS}`,
    ).bind(orgId),
  ]);
  type Raw = Omit<UpdateRow, "lines"> & OwnDetails & { changes: string; latest: string | null };
  return {
    offers: offers.results as OfferRow[],
    updates: (updates.results as Raw[]).map(({ changes, latest, id, model_id, model, kind, created_at, ...now }): UpdateRow => ({
      id, model_id, model, kind, created_at,
      lines: kind === "details" ? detailLines(now, JSON.parse(changes)) : sizeLines(latest ? JSON.parse(latest) : null, JSON.parse(changes)),
    })),
  };
}

const detailLines = (now: OwnDetails, changes: Partial<OwnDetails>) => (Object.keys(ownFields) as OwnField[]).filter((key) => changes[key] !== undefined).map((key) => ({ name: ownFields[key], now: now[key], next: changes[key]! }));
/** Only the sizes that differ. A size they left empty would be empty in the new set too, so it shows. */
function sizeLines(now: DatedMeasurements | null, next: DatedMeasurements) {
  const words = (value: string | number | null | undefined) => String(value ?? "");
  const all = [...sizes.map(({ key, name }) => ({ name, key })), { name: "Hair", key: "hair" as const }, { name: "Eyes", key: "eyes" as const }];
  const lines = all.map(({ name, key }) => ({ name, now: words(now?.[key]), next: words(next[key]) })).filter((line) => line.now !== line.next);
  return [{ name: "Measured on", now: now ? shortDay(now.takenOn) : "", next: shortDay(next.takenOn) }, ...lines];
}

export const offeredPicture = (orgId: string, id: string, size: PhotoSize) =>
  env.DB.prepare("SELECT type, body FROM model_offer_files WHERE offer_id = ? AND org_id = ? AND size = ?").bind(id, orgId, size).first<PhotoFile>();

const settled = () => new Refuse(409, "This has been answered or changed since you opened the page. Reload it and look again.");
const answers = ["yes", "no"] as const;
const because = (input: Input) => {
  const reply = text(input.reply, "Your reply", 200, false);
  return reply && `: ${reply}`;
};

/** Puts an offered photo at the end of a book, or turns it down. */
export async function answerPhoto(member: Member, id: string, input: Input) {
  const orgId = member.org.id;
  const offer = await env.DB.prepare("SELECT x.model_id, m.name FROM model_offers x JOIN models m ON m.id = x.model_id WHERE x.id = ? AND x.org_id = ?").bind(id, orgId).first<{ model_id: string; name: string }>();
  if (!offer) throw new Refuse(404, "That photo isn’t waiting any more.");
  const yes = oneOf(input.answer, answers, "The answer") === "yes";
  const reply = because(input);
  const book = yes ? oneOf(input.book, books, "The book") : "portfolio";
  // The photo keeps its id, so accepting it twice can't make two.
  const add: Statement[] = !yes ? [] : [
    env.DB.prepare(
      `INSERT OR IGNORE INTO model_photos (id, org_id, model_id, book, position, created_at) SELECT id, org_id, model_id, ?3, (SELECT coalesce(max(position), -1) + 1 FROM model_photos p WHERE p.model_id = x.model_id AND p.book = ?3), ?4
       FROM model_offers x WHERE x.id = ?1 AND x.org_id = ?2 AND (SELECT count(*) FROM model_photos p WHERE p.model_id = x.model_id AND p.book = ?3) < ${MOST_PHOTOS}`,
    ).bind(id, orgId, book, Date.now()),
    env.DB.prepare("INSERT OR IGNORE INTO model_photo_files (photo_id, org_id, size, type, body) SELECT p.id, f.org_id, f.size, f.type, f.body FROM model_offer_files f JOIN model_photos p ON p.id = f.offer_id WHERE f.offer_id = ? AND f.org_id = ?").bind(id, orgId),
  ];
  const done = await env.DB.batch([
    ...add,
    env.DB.prepare("DELETE FROM model_offers WHERE id = ?1 AND org_id = ?2 AND (?3 = 0 OR EXISTS (SELECT 1 FROM model_photos WHERE id = ?1)) RETURNING id").bind(id, orgId, yes ? 1 : 0),
    loggedIfChanged(member, yes ? "accepted a photo from" : "turned down a photo from", offer.name, offer.model_id),
  ]);
  if (!done.at(-2)?.results.length) {
    if (yes) throw new Refuse(409, `That book has ${MOST_PHOTOS} photos already, or someone else answered first. Delete a photo or reload the page.`);
    throw settled();
  }
  await tellModel(orgId, offer.model_id, yes ? "Your agency added a photo you sent" : `Your agency didn’t use a photo you sent${reply}`, "profile").run();
}

// In each: ?1 is the update, ?2 the workspace. They read the change from its own row, so what is saved is what was shown.
const from = "FROM model_updates x WHERE x.id = ?1 AND x.org_id = ?2";
const value = (field: string) => `(SELECT x.changes ->> '${field}' ${from})`;
const theirs = `(SELECT x.model_id ${from})`;
const apply = {
  details: (id: string, orgId: string) => [
    env.DB.prepare(`UPDATE models SET email = coalesce(${value("email")}, email), updated_at = ?3 WHERE id = ${theirs}`).bind(id, orgId, Date.now()),
    env.DB.prepare(`INSERT OR IGNORE INTO model_details (model_id, org_id) SELECT x.model_id, x.org_id ${from}`).bind(id, orgId),
    env.DB.prepare(`UPDATE model_details SET ${["phone", "pronouns", "city", "languages"].map((field) => `${field} = coalesce(${value(field)}, ${field})`).join(", ")} WHERE model_id = ${theirs}`).bind(id, orgId),
  ],
  measurements: (id: string, orgId: string) => [
    env.DB.prepare(
      `INSERT OR REPLACE INTO model_measurements (model_id, org_id, taken_on, height, chest, waist, hips, inseam, shoe, hair, eyes)
       SELECT x.model_id, x.org_id, ${["takenOn", "height", "chest", "waist", "hips", "inseam", "shoe", "hair", "eyes"].map((field) => `x.changes ->> '${field}'`).join(", ")} ${from}`,
    ).bind(id, orgId),
  ],
};

/** Saves what a model asked for, or turns it down. Sending again gives a change a new id, so nobody accepts something they haven't seen. */
export async function answerUpdate(member: Member, id: string, input: Input) {
  const orgId = member.org.id;
  const update = await env.DB.prepare("SELECT x.model_id, x.kind, m.name FROM model_updates x JOIN models m ON m.id = x.model_id WHERE x.id = ? AND x.org_id = ?").bind(id, orgId).first<{ model_id: string; kind: UpdateRow["kind"]; name: string }>();
  if (!update) throw new Refuse(404, "That isn’t waiting any more, or they changed it. Reload the page.");
  const yes = oneOf(input.answer, answers, "The answer") === "yes";
  const reply = because(input);
  const done = await env.DB.batch([
    ...(yes ? apply[update.kind](id, orgId) : []),
    env.DB.prepare("DELETE FROM model_updates WHERE id = ? AND org_id = ? RETURNING id").bind(id, orgId),
    loggedIfChanged(member, `${yes ? "accepted" : "turned down"} new ${update.kind} from`, update.name, update.model_id),
  ]);
  if (!done.at(-2)?.results.length) throw settled();
  await tellModel(orgId, update.model_id, yes ? `Your agency saved your new ${update.kind}` : `Your agency didn’t save your new ${update.kind}${reply}`, "profile").run();
}
