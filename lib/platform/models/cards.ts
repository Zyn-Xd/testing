import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { getCore } from "../core";
import { isToken, type MadeLink, readUntil } from "../links";
import { logged } from "../orgs";
import { hashToken, newId, newToken } from "../secrets";
import type { Member } from "../types";
import { getPhotoFile, type PhotoSize } from "./photos";
import { publicModels } from "./public";

/* A comp card by private link. It only ever shows what publicModels allows, so nobody under 18 has measurements on theirs. */

const MOST_LINKS = 10;
/** The photos after the cover. */
export const CARD_PHOTOS = 4;

export const cardLinks = async ({ org }: Member, modelId: string) =>
  (await env.DB.prepare("SELECT id, expires_on FROM card_links WHERE org_id = ? AND model_id = ? AND expires_on >= ? ORDER BY created_at").bind(org.id, modelId, todayIn(org.timezone)).all<MadeLink>()).results;

/** Makes a link and answers with its address. This is the only time it can be seen. */
export async function makeCardLink(member: Member, id: string, until: unknown) {
  const model = await getCore("models", member.org.id, id);
  if (model.status === "archived") throw new Refuse(409, "This model is archived.");
  const last = readUntil(member.org, until);
  if ((await cardLinks(member, model.id)).length >= MOST_LINKS) throw new Refuse(409, `A comp card can have up to ${MOST_LINKS} links. Cancel one first.`);
  const token = newToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM card_links WHERE org_id = ? AND model_id = ? AND expires_on < ?").bind(member.org.id, model.id, todayIn(member.org.timezone)),
    env.DB.prepare("INSERT INTO card_links (id, org_id, model_id, hash, expires_on, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, model.id, await hashToken(token), last, Date.now()),
    logged(member, "made a comp card link for", model.name, model.id),
  ]);
  return `/s/cards/${token}`;
}

export async function cancelCardLink(member: Member, id: string, link: string) {
  const model = await getCore("models", member.org.id, id);
  if (!(await env.DB.prepare("SELECT 1 AS found FROM card_links WHERE id = ? AND model_id = ? AND org_id = ?").bind(link, model.id, member.org.id).first())) throw new Refuse(404, "That link is already gone.");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM card_links WHERE id = ? AND model_id = ? AND org_id = ?").bind(link, model.id, member.org.id),
    logged(member, "cancelled a comp card link for", model.name, model.id),
  ]);
}

/** The card a link belongs to. Null when it's wrong, cancelled or past its last day, or the model has left. */
export async function openCard(token: unknown) {
  if (!isToken(token)) return null;
  const link = await env.DB.prepare("SELECT l.org_id, l.model_id, l.expires_on, o.name AS org, o.timezone FROM card_links l JOIN orgs o ON o.id = l.org_id WHERE l.hash = ?")
    .bind(await hashToken(token)).first<{ org_id: string; model_id: string; expires_on: string; org: string; timezone: string }>();
  if (!link || link.expires_on < todayIn(link.timezone)) return null;
  const [model] = await publicModels(link.org_id, [link.model_id]);
  if (!model) return null;
  const [cover, ...others] = model.photos;
  const photos = [...(cover ? [cover] : []), ...others.filter((photo) => photo.book === "portfolio").slice(0, CARD_PHOTOS)];
  return { ...link, name: model.name, photos: photos.map(({ id }) => id), measurements: model.measurements };
}

/** A photo that is on the card, and no other. */
export async function cardPhoto(token: string, photo: string, size: PhotoSize) {
  const card = await openCard(token);
  return card?.photos.includes(photo) ? getPhotoFile(card.org_id, card.model_id, photo, size) : null;
}
