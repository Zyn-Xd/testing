import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { MOST_PHOTOS } from "./rules";
import type { Book } from "./types";

export const MAX_PHOTO = 1_200_000;
export type PhotoSize = "big" | "small";
export type PhotoFile = { type: string; body: string };

/** Reads the first bytes, because a file's name and stated type can't be trusted. */
function photoType(bytes: Uint8Array) {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  throw new Refuse(400, "That file isn’t a photo.");
}
export async function readPhotoFile(value: unknown): Promise<PhotoFile> {
  if (!(value instanceof Blob)) throw new Refuse(400, "The photo didn’t arrive.");
  if (value.size > MAX_PHOTO) throw new Refuse(413, "That photo is too big.");
  const bytes = new Uint8Array(await value.arrayBuffer());
  return { type: photoType(bytes), body: Buffer.from(bytes).toString("base64") };
}

/** One picture. It checks the workspace, not who is asking: the caller must do that. */
export const getPhotoFile = (orgId: string, modelId: string, photoId: string, size: PhotoSize) =>
  env.DB.prepare("SELECT f.type, f.body FROM model_photo_files f JOIN model_photos p ON p.id = f.photo_id AND p.org_id = f.org_id WHERE f.photo_id = ? AND f.size = ? AND p.model_id = ? AND f.org_id = ?")
    .bind(photoId, size, modelId, orgId)
    .first<PhotoFile>();

const NEXT_PLACE = "SELECT coalesce(max(position), -1) + 1 FROM model_photos WHERE model_id = ? AND book = ?";
const full = () => new Refuse(409, `A book can have up to ${MOST_PHOTOS} photos. Delete one first.`);

export async function addPhoto(member: Member, modelId: string, book: Book, files: Record<PhotoSize, PhotoFile>) {
  await getCore("models", member.org.id, modelId);
  const id = newId();
  const save = (size: PhotoSize) =>
    env.DB.prepare("INSERT INTO model_photo_files (photo_id, org_id, size, type, body) SELECT id, org_id, ?, ?, ? FROM model_photos WHERE id = ?").bind(size, files[size].type, files[size].body, id);
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO model_photos (id, org_id, model_id, book, position, created_at) SELECT ?, ?, ?, ?, (${NEXT_PLACE}), ?
       WHERE (SELECT count(*) FROM model_photos WHERE model_id = ? AND book = ?) < ? RETURNING id`,
    ).bind(id, member.org.id, modelId, book, modelId, book, Date.now(), modelId, book, MOST_PHOTOS),
    save("big"),
    save("small"),
  ]);
  if (!made.results.length) throw full();
  return id;
}

export async function orderPhotos(member: Member, modelId: string, book: Book, ids: string[]) {
  await getCore("models", member.org.id, modelId);
  const { results } = await env.DB.prepare("SELECT id FROM model_photos WHERE model_id = ? AND org_id = ? AND book = ?").bind(modelId, member.org.id, book).all<{ id: string }>();
  const sent = new Set(ids);
  if (sent.size !== ids.length || results.length !== ids.length || results.some(({ id }) => !sent.has(id))) throw new Refuse(409, "The photos have changed since you opened this page. Reload it and try again.");
  await env.DB.prepare("UPDATE model_photos SET position = (SELECT key FROM json_each(?1) WHERE value = model_photos.id) WHERE model_id = ?2 AND org_id = ?3 AND book = ?4 AND id IN (SELECT value FROM json_each(?1))")
    .bind(JSON.stringify(ids), modelId, member.org.id, book)
    .run();
}

async function checkPhoto(member: Member, modelId: string, photoId: string) {
  const model = await getCore("models", member.org.id, modelId);
  const photo = await env.DB.prepare("SELECT book FROM model_photos WHERE id = ? AND model_id = ? AND org_id = ?").bind(photoId, modelId, member.org.id).first<{ book: Book }>();
  if (!photo) throw new Refuse(404, "That photo doesn’t exist.");
  return { model, photo };
}

export async function makeCover(member: Member, modelId: string, photoId: string) {
  await checkPhoto(member, modelId, photoId);
  await env.DB.prepare("INSERT INTO model_details (model_id, org_id, cover_id) VALUES (?, ?, ?) ON CONFLICT (model_id) DO UPDATE SET cover_id = excluded.cover_id").bind(modelId, member.org.id, photoId).run();
}

/** Puts a photo at the end of the other book. */
export async function changeBook(member: Member, modelId: string, photoId: string, book: Book) {
  const { photo } = await checkPhoto(member, modelId, photoId);
  if (photo.book === book) return;
  const { results } = await env.DB.prepare(
    `UPDATE model_photos SET book = ?, position = (${NEXT_PLACE}) WHERE id = ? AND model_id = ? AND org_id = ? AND (SELECT count(*) FROM model_photos WHERE model_id = ? AND book = ?) < ? RETURNING id`,
  ).bind(book, modelId, book, photoId, modelId, member.org.id, modelId, book, MOST_PHOTOS).all();
  if (!results.length) throw full();
}

export async function removePhoto(member: Member, modelId: string, photoId: string) {
  const { model } = await checkPhoto(member, modelId, photoId);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM model_photos WHERE id = ? AND model_id = ? AND org_id = ?").bind(photoId, modelId, member.org.id),
    logged(member, "deleted a photo of", model.name, modelId),
  ]);
}
