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

/** Opens a private link and adds one to its count. Nothing about the visitor is kept. Null when the link doesn't work, whatever the reason. */
export async function openPackage(token: string): Promise<SharedPackage | null> {
  if (!isToken(token)) return null;
  const now = Date.now();
  const link = await env.DB.prepare("UPDATE package_links SET opens = opens + 1 WHERE hash = ? AND cancelled_at IS NULL AND expires_at > ? RETURNING id, org_id, package_id, expires_at")
    .bind(await hashToken(token), now)
    .first<{ id: string; org_id: string; package_id: string; expires_at: number }>();
  if (!link) return null;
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
  return { title: pack.title, intro: pack.intro, org: pack.org, ends: dayIn(pack.timezone, link.expires_at), models };
}

/** A photo of someone in the package. Null when the link doesn't work, or the photo isn't one its page shows. */
export async function sharedPhoto(token: string, photoId: string, size: PhotoSize) {
  if (!isToken(token)) return null;
  const found = await env.DB.prepare(
    `SELECT l.org_id, p.model_id FROM package_links l JOIN package_models m ON m.package_id = l.package_id JOIN model_photos p ON p.model_id = m.model_id AND p.org_id = l.org_id
    WHERE l.hash = ? AND l.cancelled_at IS NULL AND l.expires_at > ? AND p.id = ?`,
  ).bind(await hashToken(token), Date.now(), photoId).first<{ org_id: string; model_id: string }>();
  if (!found) return null;
  const model = (await publicModelDetails(found.org_id, [found.model_id])).get(found.model_id);
  return model?.photos.some((p) => p.id === photoId) ? getPhotoFile(found.org_id, found.model_id, photoId, size) : null;
}

/** Saves what a client thinks of one model. The link is checked in the same statement, so a cancelled one can't slip through. */
export async function saveAnswer(token: string, input: Input) {
  const answer = input.answer === null ? null : oneOf(input.answer, answers, "The answer");
  const comment = text(input.comment, "The comment", 1000, false);
  const model = text(input.model_id, "The model", 100);
  const now = Date.now();
  const saved = isToken(token)
    ? await env.DB.prepare(
        `INSERT INTO package_answers (link_id, package_id, model_id, org_id, answer, comment, updated_at)
        SELECT l.id, l.package_id, m.model_id, l.org_id, ?1, ?2, ?3 FROM package_links l JOIN package_models m ON m.package_id = l.package_id
        WHERE l.hash = ?4 AND l.cancelled_at IS NULL AND l.expires_at > ?3 AND m.model_id = ?5
        ON CONFLICT (link_id, model_id) DO UPDATE SET answer = excluded.answer, comment = excluded.comment, updated_at = excluded.updated_at RETURNING link_id`,
      ).bind(answer, comment, now, await hashToken(token), model).first()
    : null;
  if (!saved) throw new Refuse(404, "This link has stopped working, or that model is no longer in it. Nothing was saved.");
}
