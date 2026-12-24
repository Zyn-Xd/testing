import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type About, aboutRecord, columnFor } from "../about";
import { day, oneOf } from "../input";
import { tellModel, untell } from "../me/news";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { fileKinds, fileType, MAX_FILE, type StoredFile, tidyName } from "./types";

const PIECE = 1_200_000; // Letters of base64 in one row. A multiple of four, so each piece can be read by itself.
const MOST_HERE = 40;
const MOST_BY_MODEL = 25;
const MOST_RECEIPTS = 200;
// Receipts a model sent with a cost. They have their own limit, so a busy year can't fill the room for passports and permits.
const RECEIPT = "by_model = 1 AND money = 1";
const MOST_BYTES = 300_000_000;
// Files can be passports, so only people who change records see them. Ones marked as money need that permission too.
const seen = (member: Member) => (can(member.role, "money") ? 1 : 0);

export const listFiles = async (member: Member, about: About, id: string) =>
  (await env.DB.prepare(`SELECT f.id, f.name, f.kind, f.type, f.size, f.expires_on, f.money, f.shared, f.by_model, u.name AS by, f.created_at FROM files f LEFT JOIN users u ON u.id = f.user_id WHERE f.org_id = ?1 AND f.${columnFor[about]} = ?2 AND f.money <= ?3 ORDER BY f.created_at DESC, f.id`)
    .bind(member.org.id, id, seen(member)).all<StoredFile>()).results;

export async function addFile(member: Member, about: About, recordId: unknown, form: FormData) {
  const record = await aboutRecord(member, about, recordId);
  const money = form.get("money") === "on" ? 1 : 0;
  if (money && !can(member.role, "money")) throw new Refuse(403, "Your role doesn’t allow files about money.");
  const id = await storeFile({ orgId: member.org.id, column: record.column, recordId: record.id, userId: member.user.id, money, byModel: 0 }, form);
  await logged(member, "added a file to", record.name, record.id).run();
  return id;
}

type Place = { orgId: string; column: (typeof columnFor)[About]; recordId: string; userId: string; money: 0 | 1; byModel: 0 | 1 };
/** Checks and keeps a file. Whoever calls this has checked that the person may add to this record. */
export async function storeFile({ orgId, column, recordId, userId, money, byModel }: Place, form: FormData) {
  const kind = oneOf(form.get("kind"), fileKinds, "The kind of file");
  const expires = day(form.get("expires_on"), "The date it runs out", false);
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new Refuse(400, "Choose a file first.");
  if (file.size > MAX_FILE) throw new Refuse(413, "That file is too big. The most is 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const real = fileType(bytes, file.name);
  if (!real) throw new Refuse(400, "Use a PDF, a Word file (.docx) or a JPEG, PNG or WebP picture.");
  const body = Buffer.from(bytes).toString("base64");
  const pieces = Array.from({ length: Math.ceil(body.length / PIECE) }, (_, i) => body.slice(i * PIECE, (i + 1) * PIECE));
  const id = newId();
  const here = `(SELECT count(*) FROM files WHERE org_id = ?2 AND ${column} = ?3 AND`;
  // The limits are in the statement itself, so uploads at the same time can't go past them. A model's own files can't fill all the room.
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO files (id, org_id, ${column}, name, kind, type, size, expires_on, money, user_id, created_at, by_model) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12
       WHERE ${byModel && money ? `${here} ${RECEIPT}) < ${MOST_RECEIPTS}` : `${here} NOT (${RECEIPT})) < ${MOST_HERE} AND (?12 = 0 OR ${here} by_model = 1 AND money = 0) < ${MOST_BY_MODEL})`}
       AND (SELECT coalesce(sum(size), 0) FROM files WHERE org_id = ?2) + ?7 <= ${MOST_BYTES} RETURNING id`,
    ).bind(id, orgId, recordId, tidyName(file.name, real.ending), kind, real.type, file.size, expires, money, userId, Date.now(), byModel),
    ...pieces.map((piece, i) => env.DB.prepare("INSERT INTO file_parts (file_id, org_id, part, body) SELECT id, org_id, ?, ? FROM files WHERE id = ?").bind(i, piece, id)),
  ]);
  if (!made.results.length) throw new Refuse(409, byModel ? "There is no room for another file. Ask your agency to delete some first." : `There is no room: up to ${MOST_HERE} files here and ${MOST_BYTES / 1_000_000} MB in the workspace. Delete one first.`);
  return id;
}

type Found = { id: string; name: string; type: string; money: number; record: string; record_id: string };
async function findFile(member: Member, id: string) {
  const file = await env.DB.prepare(
    `SELECT f.id, f.name, f.type, f.money, coalesce(m.name, c.name, j.title) AS record, coalesce(f.model_id, f.client_id, f.job_id) AS record_id FROM files f
     LEFT JOIN models m ON m.id = f.model_id LEFT JOIN clients c ON c.id = f.client_id LEFT JOIN jobs j ON j.id = f.job_id WHERE f.id = ? AND f.org_id = ? AND f.money <= ?`,
  ).bind(id, member.org.id, seen(member)).first<Found>();
  if (!file) throw new Refuse(404, "That file doesn’t exist.");
  return file;
}

/** The file itself. Each opening goes in the workspace's history, because these can be passports. */
export async function openFile(member: Member, id: string) {
  const file = await findFile(member, id);
  const [bytes] = await Promise.all([fileBytes(member.org.id, id), logged(member, "opened a file of", file.record, file.record_id).run()]);
  return { ...file, bytes };
}
export async function fileBytes(orgId: string, id: string) {
  const { results } = await env.DB.prepare("SELECT body FROM file_parts WHERE file_id = ? AND org_id = ? ORDER BY part").bind(id, orgId).all<{ body: string }>();
  return Buffer.concat(results.map(({ body }) => Buffer.from(body, "base64")));
}
/** Always a download, so nothing inside a file can run on this site. */
export const fileAnswer = ({ name, type, bytes }: { name: string; type: string; bytes: Buffer }) =>
  new Response(new Uint8Array(bytes), {
    headers: { "content-type": type, "content-length": String(bytes.length), "content-disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`, "x-content-type-options": "nosniff", "cache-control": "no-store" },
  });

/** Shows a model's file in their own account, or stops showing it. Files of clients and bookings can't be shared this way. */
export async function shareFile(member: Member, id: string, on: boolean) {
  const file = await findFile(member, id);
  const done = await env.DB.prepare("UPDATE files SET shared = ? WHERE id = ? AND org_id = ? AND model_id IS NOT NULL RETURNING id").bind(on ? 1 : 0, id, member.org.id).first();
  if (!done) throw new Refuse(400, "Only a model’s own files can be shown to them.");
  await env.DB.batch([
    logged(member, on ? "shared a file with" : "stopped sharing a file with", file.record, file.record_id),
    untell(member.org.id, id),
    ...(on ? [tellModel(member.org.id, file.record_id, `A file for you: ${file.name}`, "files", id)] : []),
  ]);
}
export async function removeFile(member: Member, id: string) {
  const file = await findFile(member, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM files WHERE id = ? AND org_id = ?").bind(id, member.org.id), untell(member.org.id, id), logged(member, "deleted a file of", file.record, file.record_id)]);
}
