import { env } from "@/lib/server/env";
import { Refuse } from "@/lib/server/http";
import type { ModelShows, PageData, PageKind, SiteDoc, SiteImage, SitePage, SiteSettings } from "./types";

export type SiteRow = { settings: SiteSettings; revision: number; live_version: string | null; live_revision: number | null };
type PageRow = { id: string; kind: PageKind; slug: string; data: string; revision: number; updated_at: number };
export type DraftPage = SitePage & { revision: number; updatedAt: number };

export const readPage = ({ id, kind, slug, data, revision, updated_at }: PageRow): DraftPage => ({ id, kind, slug, ...(JSON.parse(data) as PageData), revision, updatedAt: updated_at });
export const pageJson = ({ inMenu, name, title, description, sections, share, noindex }: PageData) => JSON.stringify({ inMenu, name, title, description, sections, share, noindex } satisfies PageData);

/** Null until someone starts the site. */
export async function findDraft(orgId: string) {
  const [sites, pages] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare("SELECT settings, revision, live_version, live_revision FROM sites WHERE org_id = ?").bind(orgId),
    env.DB.prepare("SELECT id, kind, slug, data, revision, updated_at FROM site_pages WHERE org_id = ? ORDER BY position, id").bind(orgId),
  ]);
  const row = sites.results[0] as (Omit<SiteRow, "settings"> & { settings: string }) | undefined;
  return row ? { site: { ...row, settings: JSON.parse(row.settings) as SiteSettings } as SiteRow, pages: (pages.results as unknown as PageRow[]).map(readPage) } : null;
}
export async function getDraft(orgId: string) {
  const draft = await findDraft(orgId);
  if (!draft) throw new Refuse(404, "The website hasn’t been started yet.");
  return draft;
}
export async function getPage(orgId: string, id: string) {
  const row = await env.DB.prepare("SELECT id, kind, slug, data, revision, updated_at FROM site_pages WHERE id = ? AND org_id = ?").bind(id, orgId).first<PageRow>();
  if (!row) throw new Refuse(404, "That page doesn’t exist.");
  return readPage(row);
}
/** Marks the draft as changed. It goes in the same batch as every change to it. */
export const touched = (orgId: string) => env.DB.prepare("UPDATE sites SET revision = revision + 1, updated_at = ? WHERE org_id = ?").bind(Date.now(), orgId);

export const insertPage = (orgId: string, page: SitePage, position: number) =>
  env.DB.prepare("INSERT INTO site_pages (id, org_id, kind, slug, position, data, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(page.id, orgId, page.kind, page.slug, position, pageJson(page), Date.now());

export const clash = (error: unknown) => String(error).includes("UNIQUE constraint failed");

export const listImages = async (orgId: string) =>
  (await env.DB.prepare("SELECT id, alt_en, alt_fr, width, height, small_width FROM site_images WHERE org_id = ? ORDER BY created_at DESC, id LIMIT 200").bind(orgId).all<SiteImage>()).results;

/** The site's chosen models, in order, whatever their status, for the studio. */
export const chosenModels = async (orgId: string) =>
  (
    await env.DB.prepare("SELECT m.id, m.name, m.status, s.shows, s.page, s.board FROM site_models s JOIN models m ON m.id = s.model_id AND m.org_id = s.org_id WHERE s.org_id = ? ORDER BY s.position, m.name LIMIT 200")
      .bind(orgId)
      .all<{ id: string; name: string; status: string; shows: ModelShows; page: number; board: string }>()
  ).results;

/** Refuses photos from elsewhere, and quietly leaves out models that aren't chosen for this site. Links to pages are looked up inside the site itself, so they can't reach another one. */
export async function checkReferences<T extends Pick<SitePage, "sections">>(orgId: string, page: T, images: string[]): Promise<T> {
  const wanted = [...new Set(images)];
  const [found, models] = await Promise.all([
    env.DB.prepare("SELECT count(*) AS n FROM site_images WHERE org_id = ? AND id IN (SELECT value FROM json_each(?))").bind(orgId, JSON.stringify(wanted)).first<{ n: number }>(),
    chosenModels(orgId),
  ]);
  if (found?.n !== wanted.length) throw new Refuse(404, "One of the photos doesn’t exist any more. Choose another.");
  const known = new Set(models.map((m) => m.id));
  return { ...page, sections: page.sections.map((s) => (s.type === "models" ? { ...s, models: s.models.filter((id) => known.has(id)) } : s)) };
}

export const toDoc = (settings: SiteSettings, pages: DraftPage[]): SiteDoc => ({ settings, pages: pages.map(({ revision: _, updatedAt: __, ...page }) => page) });
