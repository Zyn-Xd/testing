import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { answerOn, photoIn, readPackage } from "../castings/shared";
import type { Input } from "../input";
import type { PhotoSize } from "../models/photos";
import { newId } from "../secrets";
import type { ClientVisit } from "./visit";

/* Models the agency picked for this client and chose to show in their account. */

const SHOWN = "p.org_id = ?1 AND p.client_id = ?2 AND p.shown_at IS NOT NULL";
/** Answers hang on a link, so each person has one here too. Its hash has a colon in it, which no real link's can, so nobody can open it by address. */
const keyOf = (packageId: string, { user }: ClientVisit) => `account:${packageId}:${user.id}`;

export type ClientPackage = { id: string; title: string; shown_at: number; models: number; answered: number };
/** `answered` is how many this person has said something about. Others at the client answer for themselves. */
export const clientPackages = async (visit: ClientVisit) =>
  (await env.DB.prepare(
    `SELECT p.id, p.title, p.shown_at, (SELECT count(*) FROM package_models m JOIN models x ON x.id = m.model_id AND x.status <> 'archived' WHERE m.package_id = p.id) AS models,
       (SELECT count(*) FROM package_answers a JOIN package_links l ON l.id = a.link_id JOIN models x ON x.id = a.model_id AND x.status <> 'archived' WHERE a.package_id = p.id AND l.hash = 'account:' || p.id || ':' || ?3 AND a.answer IS NOT NULL) AS answered
     FROM packages p WHERE ${SHOWN} ORDER BY p.shown_at DESC, p.id LIMIT 100`,
  ).bind(visit.org_id, visit.client_id, visit.user.id).all<ClientPackage>()).results;

async function need(visit: ClientVisit, id: string) {
  const found = await env.DB.prepare(`SELECT p.id FROM packages p WHERE ${SHOWN} AND p.id = ?3`).bind(visit.org_id, visit.client_id, id).first<{ id: string }>();
  if (!found) throw new Refuse(404, "That isn’t here any more. The agency may have taken it back.");
  return found.id;
}

export async function openClientPackage(visit: ClientVisit, id: string) {
  const packageId = await need(visit, id);
  // The name is only for the agency, so it follows them if they change it.
  const link = await env.DB.prepare(
    `INSERT INTO package_links (id, org_id, package_id, name, hash, opens, expires_at, created_at) VALUES (?, ?, ?, ?, ?, 1, 0, ?)
     ON CONFLICT (hash) DO UPDATE SET opens = opens + 1, name = excluded.name RETURNING id, org_id, package_id`,
  ).bind(newId(), visit.org_id, packageId, visit.user.name, keyOf(packageId, visit), Date.now()).first<{ id: string; org_id: string; package_id: string }>();
  return link && readPackage(link);
}
export async function answerClientPackage(visit: ClientVisit, id: string, input: Input) {
  await answerOn(keyOf(await need(visit, id), visit), input);
}
export const clientPhoto = async (visit: ClientVisit, id: string, photoId: string, size: PhotoSize) => photoIn(visit.org_id, await need(visit, id), photoId, size);
