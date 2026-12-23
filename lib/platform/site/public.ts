import { cache } from "react";
import { env } from "@/lib/server/env";
import type { OrgKind } from "../types";
import { findDraft, toDoc } from "./data";
import type { SiteDoc, SiteImage } from "./types";

/** What a page of a public site is drawn from. */
export type PublicSite = { orgId: string; kind: OrgKind; handle: string; doc: SiteDoc; publishedAt: number };
type Row = { org_id: string; kind: OrgKind; doc: string; created_at: number };

/** The version visitors see. Null when there is no such workspace or its site is off. Read once per visit. */
export const loadLiveSite = cache(async (handle: string): Promise<PublicSite | null> => {
  const row = await env.DB.prepare("SELECT o.id AS org_id, o.kind, v.doc, v.created_at FROM orgs o JOIN sites s ON s.org_id = o.id JOIN site_versions v ON v.id = s.live_version AND v.org_id = o.id WHERE o.handle = ?").bind(handle).first<Row>();
  return row && { orgId: row.org_id, kind: row.kind, handle, doc: JSON.parse(row.doc) as SiteDoc, publishedAt: row.created_at };
});

/** The draft, or an earlier version by its number. Only for someone already checked with pageMember. */
export const loadPreview = cache(async (orgId: string, kind: OrgKind, handle: string, version: number | null): Promise<PublicSite | null> => {
  if (version === null) {
    const draft = await findDraft(orgId);
    return draft && { orgId, kind, handle, doc: toDoc(draft.site.settings, draft.pages), publishedAt: 0 };
  }
  const row = await env.DB.prepare("SELECT doc, created_at FROM site_versions WHERE org_id = ? AND number = ?").bind(orgId, version).first<Row>();
  return row && { orgId, kind, handle, doc: JSON.parse(row.doc) as SiteDoc, publishedAt: row.created_at };
});

export const loadImages = cache(async (orgId: string, ids: string): Promise<Map<string, SiteImage>> => {
  const { results } = await env.DB.prepare("SELECT id, alt_en, alt_fr, width, height, small_width FROM site_images WHERE org_id = ? AND id IN (SELECT value FROM json_each(?))").bind(orgId, ids).all<SiteImage>();
  return new Map(results.map((image) => [image.id, image]));
});

export type PublicModel = { id: string; name: string };
/**
 * Everything the public may know about the models on a site: for now, their names.
 * This is the one place to join the `models` module's public details and photos. Keep the join on site_models,
 * because it holds the staff's one-by-one choice, and add only fields that module marks as public.
 */
export async function loadPublicModels(orgId: string): Promise<PublicModel[]> {
  const { results } = await env.DB.prepare("SELECT m.id, m.name FROM site_models s JOIN models m ON m.id = s.model_id AND m.org_id = s.org_id WHERE s.org_id = ? AND m.status = 'active' ORDER BY s.position, m.name LIMIT 200").bind(orgId).all<PublicModel>();
  return results;
}
