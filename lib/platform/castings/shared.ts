import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, oneOf, text } from "../input";
import { getPhotoFile, type PhotoSize } from "../models/photos";
import { publicModels } from "../models/public";
import { hashToken } from "../secrets";
import { answers, dayIn } from "./rules";
import type { Answer, PublicModel, SharedPackage } from "./types";

/**
 * The one place client-facing pages get models from. Never add emails, statuses or anything else private.
 * Whether someone is under 18 stays here too: it is why their measurements are missing, and not the client's business.
 */
export async function publicModelDetails(orgId: string, modelIds: string[]): Promise<Map<string, PublicModel>> {
  return new Map((await publicModels(orgId, modelIds)).map(({ minor: _, ...model }) => [model.id, model]));
}

const isToken = (token: string) => /^[0-9a-f]{64}$/.test(token);

type Link = { id: string; org_id: string; package_id: string };
/** What the person behind a link sees, with their own answers. Whoever calls this has checked that they may. */
export async function readPackage(link: Link) {
  const [pack, { results: picked }] = await Promise.all([
    env.DB.prepare("SELECT p.title, p.intro, o.name AS org, o.timezone FROM packages p JOIN orgs o ON o.id = p.org_id WHERE p.id = ? AND p.org_id = ?").bind(link.package_id, link.org_id).first<{ title: string; intro: string; org: string; timezone: string }>(),
    env.DB.prepare(
      `SELECT m.model_id, m.note, a.answer, coalesce(a.comment, '') AS comment FROM package_models m LEFT JOIN package_answers a ON a.link_id = ? AND a.model_id = m.model_id
      WHERE m.package_id = ? AND m.org_id = ? ORDER BY m.position`,
    ).bind(link.id, link.package_id, link.org_id).all<{ model_id: string; note: string; answer: Answer | null; comment: string }>(),
  ]);
  if (!pack) return null;
  const details = await publicModelDetails(link.org_id, picked.map((item) => item.model_id));
  const models = picked.flatMap(({ model_id, note, answer, comment }) => {
    const model = details.get(model_id);
    return model ? [{ ...model, note, answer, comment }] : [];
  });
  return { ...pack, models };
}

/** Opens a private link and adds one to its count. Nothing about the visitor is kept. Null when the link doesn't work, whatever the reason. */
export async function openPackage(token: string): Promise<SharedPackage | null> {
  if (!isToken(token)) return null;
  const link = await env.DB.prepare("UPDATE package_links SET opens = opens + 1 WHERE hash = ? AND cancelled_at IS NULL AND expires_at > ? RETURNING id, org_id, package_id, expires_at")
    .bind(await hashToken(token), Date.now())
    .first<Link & { expires_at: number }>();
  const pack = link && (await readPackage(link));
  return pack && { title: pack.title, intro: pack.intro, org: pack.org, ends: dayIn(pack.timezone, link.expires_at), models: pack.models };
}

/** A photo of someone in the package. Null when the link doesn't work, or the photo isn't one its page shows. */
export async function sharedPhoto(token: string, photoId: string, size: PhotoSize) {
  if (!isToken(token)) return null;
  const link = await env.DB.prepare("SELECT org_id, package_id FROM package_links WHERE hash = ? AND cancelled_at IS NULL AND expires_at > ?").bind(await hashToken(token), Date.now()).first<Omit<Link, "id">>();
  return link && photoIn(link.org_id, link.package_id, photoId, size);
}
/** A photo of someone in this package, if its page shows it. */
export async function photoIn(orgId: string, packageId: string, photoId: string, size: PhotoSize) {
  const found = await env.DB.prepare("SELECT p.model_id FROM package_models m JOIN model_photos p ON p.model_id = m.model_id AND p.org_id = m.org_id WHERE m.package_id = ? AND m.org_id = ? AND p.id = ?").bind(packageId, orgId, photoId).first<{ model_id: string }>();
  if (!found) return null;
  const model = (await publicModelDetails(orgId, [found.model_id])).get(found.model_id);
  return model?.photos.some((p) => p.id === photoId) ? getPhotoFile(orgId, found.model_id, photoId, size) : null;
}

const GONE = "This link has stopped working, or that model is no longer in it. Nothing was saved.";
/** Saves what a client thinks of one model. The link is checked in the same statement, so a cancelled one can't slip through. */
export async function saveAnswer(token: string, input: Input) {
  if (!isToken(token)) throw new Refuse(404, GONE);
  await answerOn(await hashToken(token), input, Date.now());
}
/** The same for a link known by its hash. Give `now` for a link that can end. */
export async function answerOn(hash: string, input: Input, now?: number) {
  const answer = input.answer === null ? null : oneOf(input.answer, answers, "The answer");
  const comment = text(input.comment, "The comment", 1000, false);
  const model = text(input.model_id, "The model", 100);
  const saved = await env.DB.prepare(
    `INSERT INTO package_answers (link_id, package_id, model_id, org_id, answer, comment, updated_at)
    SELECT l.id, l.package_id, m.model_id, l.org_id, ?1, ?2, ?3 FROM package_links l JOIN package_models m ON m.package_id = l.package_id
    WHERE l.hash = ?4 AND l.cancelled_at IS NULL AND (?6 IS NULL OR l.expires_at > ?6) AND m.model_id = ?5
    ON CONFLICT (link_id, model_id) DO UPDATE SET answer = excluded.answer, comment = excluded.comment, updated_at = excluded.updated_at RETURNING link_id`,
  ).bind(answer, comment, Date.now(), hash, model, now ?? null).first();
  if (!saved) throw new Refuse(404, GONE);
}
