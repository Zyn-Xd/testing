import { cache } from "react";
import { env } from "@/lib/server/env";
import { publicModels } from "../models/public";
import type { Measurements } from "../models/types";
import type { Org, OrgKind } from "../types";
import { findDraft, toDoc } from "./data";
import { imageInfo } from "./image-info";
import { shownDoc } from "./rules";
import type { ModelShows, SiteDoc, SiteImage } from "./types";

/** What a page of a public site is drawn from. */
export type PublicSite = { orgId: string; kind: OrgKind; handle: string; timezone: string; doc: SiteDoc; publishedAt: number };
type Row = { org_id: string; kind: OrgKind; timezone: string; doc: string; created_at: number };

/** The version visitors see. Null when there is no such workspace or its site is off. Read once per visit. */
export const loadLiveSite = cache(async (handle: string): Promise<PublicSite | null> => {
  const row = await env.DB.prepare("SELECT o.id AS org_id, o.kind, o.timezone, v.doc, v.created_at FROM orgs o JOIN sites s ON s.org_id = o.id JOIN site_versions v ON v.id = s.live_version AND v.org_id = o.id WHERE o.handle = ?").bind(handle).first<Row>();
  return row && { orgId: row.org_id, kind: row.kind, handle, timezone: row.timezone, doc: shownDoc(JSON.parse(row.doc) as SiteDoc), publishedAt: row.created_at };
});

/** Every website that is published, for search engines. */
export const liveHandles = async () =>
  (await env.DB.prepare("SELECT o.handle FROM sites s JOIN orgs o ON o.id = s.org_id WHERE s.live_version IS NOT NULL ORDER BY o.handle LIMIT 2000").all<{ handle: string }>()).results.map((row) => row.handle);

/** Where a page that used to have this address lives now. Null when it never existed, or has been taken down. */
export async function movedTo(site: PublicSite, slug: string): Promise<string | null> {
  const row = await env.DB.prepare("SELECT page_id FROM site_moves WHERE org_id = ? AND slug = ?").bind(site.orgId, slug).first<{ page_id: string }>();
  const page = row && site.doc.pages.find((p) => p.id === row.page_id);
  return page && page.slug !== slug ? page.slug : null;
}

/** The draft, or an earlier version by its number. Only for someone already checked with pageMember. */
export const loadPreview = cache(async ({ id: orgId, kind, handle, timezone }: Org, version: number | null): Promise<PublicSite | null> => {
  if (version === null) {
    const draft = await findDraft(orgId);
    return draft && { orgId, kind, handle, timezone, doc: shownDoc(toDoc(draft.site.settings, draft.pages)), publishedAt: 0 };
  }
  const row = await env.DB.prepare("SELECT doc, created_at FROM site_versions WHERE org_id = ? AND number = ?").bind(orgId, version).first<Row>();
  return row && { orgId, kind, handle, timezone, doc: shownDoc(JSON.parse(row.doc) as SiteDoc), publishedAt: row.created_at };
});

export const loadImages = cache(async (orgId: string, ids: string): Promise<Map<string, SiteImage>> => {
  const { results } = await env.DB.prepare("SELECT id, alt_en, alt_fr, width, height, small_width FROM site_images WHERE org_id = ? AND id IN (SELECT value FROM json_each(?))").bind(orgId, ids).all<SiteImage>();
  return new Map(results.map((image) => [image.id, image]));
});

/** `photos` holds every portfolio photo, cover first, and only for models with their own page. Empty means no page. */
export type PublicModel = { id: string; name: string; photo: string | null; photos: string[]; measurements: Measurements | null; board: string };
type Chosen = { id: string; name: string; shows: ModelShows; page: number; board: string };

/** Adds what staff chose to show of each model. Only portfolio photos are used, and under-18s are always name only. */
async function withDetails(orgId: string, chosen: Chosen[]): Promise<PublicModel[]> {
  const details = new Map((await publicModels(orgId, chosen.filter((m) => m.shows !== "name").map((m) => m.id))).map((m) => [m.id, m]));
  return chosen.map(({ id, name, shows, page, board }) => {
    const model = details.get(id);
    if (!model || model.minor) return { id, name, photo: null, photos: [], measurements: null, board };
    const portfolio = model.photos.filter((p) => p.book === "portfolio").map((p) => p.id);
    return { id, name, photo: portfolio[0] ?? null, photos: page ? portfolio : [], measurements: shows === "sizes" ? model.measurements : null, board };
  });
}

/** Everything the public may know about the models on a site. Keep the join on site_models, because it holds the staff's one-by-one choice. */
export const loadPublicModels = cache(async (orgId: string): Promise<PublicModel[]> => {
  const { results } = await env.DB.prepare("SELECT m.id, m.name, s.shows, s.page, s.board FROM site_models s JOIN models m ON m.id = s.model_id AND m.org_id = s.org_id WHERE s.org_id = ? AND m.status = 'active' ORDER BY s.position, m.name LIMIT 200").bind(orgId).all<Chosen>();
  return withDetails(orgId, results);
});

/** The width and height of model photos, read from the start of each file. A photo that can't be read is left out. */
export async function loadPhotoSizes(orgId: string, ids: string[]): Promise<Map<string, { width: number; height: number }>> {
  const { results } = await env.DB.prepare("SELECT photo_id, substr(body, 1, 4000) AS start FROM model_photo_files WHERE org_id = ? AND size = 'big' AND photo_id IN (SELECT value FROM json_each(?))").bind(orgId, JSON.stringify(ids)).all<{ photo_id: string; start: string }>();
  return new Map(results.flatMap(({ photo_id, start }) => {
    const info = imageInfo(Buffer.from(start, "base64"));
    return info ? [[photo_id, { width: info.width, height: info.height }] as const] : [];
  }));
}

/** Whose photo this is, if the site shows it: the one on their card, or any portfolio photo when they have their own page. `live` says whether the site is published. */
export async function photoOnSite(handle: string, photoId: string): Promise<{ orgId: string; modelId: string; live: boolean } | null> {
  const row = await env.DB.prepare(
    `SELECT o.id AS org_id, m.id, m.name, s.shows, s.page, s.board, EXISTS (SELECT 1 FROM sites w WHERE w.org_id = o.id AND w.live_version IS NOT NULL) AS live
    FROM orgs o JOIN model_photos p ON p.org_id = o.id JOIN models m ON m.id = p.model_id AND m.org_id = o.id JOIN site_models s ON s.model_id = m.id AND s.org_id = o.id
    WHERE o.handle = ? AND p.id = ? AND m.status = 'active'`,
  ).bind(handle, photoId).first<Chosen & { org_id: string; live: number }>();
  if (!row) return null;
  const [model] = await withDetails(row.org_id, [row]);
  return model.photo === photoId || model.photos.includes(photoId) ? { orgId: row.org_id, modelId: row.id, live: row.live === 1 } : null;
}
