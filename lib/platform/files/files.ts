import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type About, aboutRecord, columnFor } from "../about";
import { day, oneOf } from "../input";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { fileKinds, fileType, MAX_FILE, type StoredFile, tidyName } from "./types";

const PIECE = 1_200_000; // Letters of base64 in one row. A multiple of four, so each piece can be read by itself.
const MOST_HERE = 40;
const MOST_BYTES = 300_000_000;
// Files can be passports, so only people who change records see them. Ones marked as money need that permission too.
const seen = (member: Member) => (can(member.role, "money") ? 1 : 0);

export const listFiles = async (member: Member, about: About, id: string) =>
  (await env.DB.prepare(`SELECT f.id, f.name, f.kind, f.type, f.size, f.expires_on, f.money, u.name AS by, f.created_at FROM files f LEFT JOIN users u ON u.id = f.user_id WHERE f.org_id = ?1 AND f.${columnFor[about]} = ?2 AND f.money <= ?3 ORDER BY f.created_at DESC, f.id`)
    .bind(member.org.id, id, seen(member)).all<StoredFile>()).results;

export async function addFile(member: Member, about: About, recordId: unknown, form: FormData) {
  const record = await aboutRecord(member, about, recordId);
  const kind = oneOf(form.get("kind"), fileKinds, "The kind of file");
  const expires = day(form.get("expires_on"), "The date it runs out", false);
  const money = form.get("money") === "on" ? 1 : 0;
  if (money && !can(member.role, "money")) throw new Refuse(403, "Your role doesn’t allow files about money.");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new Refuse(400, "Choose a file first.");
  if (file.size > MAX_FILE) throw new Refuse(413, "That file is too big. The most is 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const real = fileType(bytes, file.name);
  if (!real) throw new Refuse(400, "Use a PDF, a Word file (.docx) or a JPEG, PNG or WebP picture.");
  const body = Buffer.from(bytes).toString("base64");
  const pieces = Array.from({ length: Math.ceil(body.length / PIECE) }, (_, i) => body.slice(i * PIECE, (i + 1) * PIECE));
  const id = newId();
  const name = tidyName(file.name, real.ending);
  // The limits are in the statement itself, so uploads at the same time can't go past them.
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO files (id, org_id, ${record.column}, name, kind, type, size, expires_on, money, user_id, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11
       WHERE (SELECT count(*) FROM files WHERE org_id = ?2 AND ${record.column} = ?3) < ${MOST_HERE} AND (SELECT coalesce(sum(size), 0) FROM files WHERE org_id = ?2) + ?7 <= ${MOST_BYTES} RETURNING id`,
    ).bind(id, member.org.id, record.id, name, kind, real.type, file.size, expires, money, member.user.id, Date.now()),
    ...pieces.map((piece, i) => env.DB.prepare("INSERT INTO file_parts (file_id, org_id, part, body) SELECT id, org_id, ?, ? FROM files WHERE id = ?").bind(i, piece, id)),
  ]);
  if (!made.results.length) throw new Refuse(409, `There is no room: up to ${MOST_HERE} files here and ${MOST_BYTES / 1_000_000} MB in the workspace. Delete one first.`);
  await logged(member, "added a file to", record.name, record.id).run();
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
  const [{ results }] = await env.DB.batch<{ body: string }>([
    env.DB.prepare("SELECT body FROM file_parts WHERE file_id = ? AND org_id = ? ORDER BY part").bind(id, member.org.id),
    logged(member, "opened a file of", file.record, file.record_id),
  ]);
  return { ...file, bytes: Buffer.concat(results.map(({ body }) => Buffer.from(body, "base64"))) };
}
export async function removeFile(member: Member, id: string) {
  const file = await findFile(member, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM files WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted a file of", file.record, file.record_id)]);
}
