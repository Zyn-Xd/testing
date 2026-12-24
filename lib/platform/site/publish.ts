import { env } from "@/lib/server/env";
import { Refuse } from "@/lib/server/http";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { chosenModels, clash, getDraft, insertPage, listImages, toDoc, touched } from "./data";
import { most, pageImages, problems, withoutLost } from "./rules";
import { applySettings } from "../models/applications";
import type { SiteDoc } from "./types";

const MAX_BYTES = 1_500_000; // A database row holds 2 MB.

export type VersionRow = { id: string; number: number; created_at: number; by: string | null };
export const listVersions = async (orgId: string) =>
  (await env.DB.prepare("SELECT v.id, v.number, v.created_at, u.name AS by FROM site_versions v LEFT JOIN users u ON u.id = v.user_id WHERE v.org_id = ? ORDER BY v.number DESC LIMIT 50").bind(orgId).all<VersionRow>()).results;

async function getVersion(orgId: string, id: string) {
  const row = await env.DB.prepare("SELECT id, number, doc FROM site_versions WHERE id = ? AND org_id = ?").bind(id, orgId).first<{ id: string; number: number; doc: string }>();
  if (!row) throw new Refuse(404, "That version doesn’t exist.");
  return { ...row, doc: JSON.parse(row.doc) as SiteDoc };
}

export async function publish(member: Member, revision: number) {
  const { id: orgId } = member.org;
  const [{ site, pages }, models, { open }] = await Promise.all([getDraft(orgId), chosenModels(orgId), applySettings(orgId)]);
  if (site.revision !== revision) throw new Refuse(409, "The website changed since you opened this page. Look at it again, then publish.");
  if (site.live_revision === revision) throw new Refuse(409, "Nothing has changed since it was last published.");
  const doc = toDoc(site.settings, pages);
  const active = models.filter((m) => m.status === "active");
  const [first] = problems(doc, active.length, { applying: open, boards: active.map((m) => m.board) });
  if (first) throw new Refuse(400, `Finish this first. ${first.text}`);
  const json = JSON.stringify(doc);
  if (new TextEncoder().encode(json).length > MAX_BYTES) throw new Refuse(413, "The website has too much text to publish. Shorten some pages.");
  const id = newId();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO site_versions (id, org_id, number, from_revision, doc, user_id, created_at) SELECT ?1, ?2, coalesce(max(number), 0) + 1, ?3, ?4, ?5, ?6 FROM site_versions WHERE org_id = ?2").bind(id, orgId, revision, json, member.user.id, Date.now()),
      env.DB.prepare("UPDATE sites SET live_version = ?, live_revision = ? WHERE org_id = ?").bind(id, revision, orgId),
      env.DB.prepare("DELETE FROM site_versions WHERE org_id = ?1 AND id <> ?2 AND number <= (SELECT max(number) FROM site_versions WHERE org_id = ?1) - ?3").bind(orgId, id, most.versions),
      logged(member, "published", "Website", id),
    ]);
  } catch (error) {
    if (clash(error)) throw new Refuse(409, "Someone else has just published this.");
    throw error;
  }
}

export async function takeOffline(member: Member) {
  await getDraft(member.org.id);
  await env.DB.batch([
    env.DB.prepare("UPDATE sites SET live_version = NULL, live_revision = NULL, revision = revision + 1 WHERE org_id = ?").bind(member.org.id),
    logged(member, "took offline", "Website"),
  ]);
}

/** Shows an earlier version to visitors straight away. The draft stays as it is. */
export async function goLive(member: Member, versionId: string) {
  const { id: orgId } = member.org;
  const [version, images] = await Promise.all([getVersion(orgId, versionId), listImages(orgId)]);
  const known = new Set(images.map((i) => i.id));
  if ([...version.doc.pages.flatMap(pageImages), version.doc.settings.logo].some((image) => image && !known.has(image))) throw new Refuse(409, "This version uses photos that have been deleted. Copy it to the draft and choose others.");
  await env.DB.batch([
    env.DB.prepare("UPDATE sites SET live_version = ?, live_revision = NULL, revision = revision + 1 WHERE org_id = ?").bind(version.id, orgId),
    logged(member, "went back to", `Website version ${version.number}`, version.id),
  ]);
}

/** Replaces the whole draft with an earlier version. */
export async function copyToDraft(member: Member, versionId: string) {
  const { id: orgId } = member.org;
  const [version, images] = await Promise.all([getVersion(orgId, versionId), listImages(orgId)]);
  const known = new Set(images.map((i) => i.id));
  const pages = version.doc.pages.map(({ share = "", ...page }) => ({ ...page, ...(known.has(share) && { share }), sections: page.sections.map((s) => withoutLost(s, (image) => known.has(image))) }));
  const { logo = "", ...settings } = version.doc.settings;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM site_pages WHERE org_id = ?").bind(orgId),
    ...pages.map((page, i) => insertPage(orgId, page, i)),
    env.DB.prepare("UPDATE sites SET settings = ? WHERE org_id = ?").bind(JSON.stringify({ ...settings, logo: known.has(logo) ? logo : "" }), orgId),
    touched(orgId),
    logged(member, "copied to the draft", `Website version ${version.number}`, version.id),
  ]);
}
