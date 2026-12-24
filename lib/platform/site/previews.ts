import { env } from "../../server/env";
import { type Input, object } from "../input";
import type { Member } from "../types";
import { pageData, siteSettings } from "./check";
import { checkReferences, getPage } from "./data";
import { pageImages } from "./rules";
import type { PageData, SiteDoc, SiteSettings } from "./types";

const A_DAY = 24 * 60 * 60 * 1000;
/** `about` is a page’s id, or "look" for the look and details. */
const key = (member: Member, about: string) => [member.org.id, member.user.id, about];

/** Keeps what someone is typing, checked like a real save, so the preview can draw it. The draft itself doesn’t change. */
export async function keepPreview(member: Member, input: Input) {
  const { id: orgId } = member.org;
  let about = "look";
  let data: PageData | SiteSettings;
  if (input.page !== undefined) {
    const sent = object(input.page);
    about = (await getPage(orgId, String(sent.id))).id;
    const page = pageData(sent);
    data = await checkReferences(orgId, page, pageImages(page));
  } else {
    data = siteSettings(object(input.settings));
    if (data.logo) await checkReferences(orgId, { sections: [] }, [data.logo]);
  }
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO site_previews (org_id, user_id, about, data, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (org_id, user_id, about) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(...key(member, about), JSON.stringify(data), now),
    env.DB.prepare("DELETE FROM site_previews WHERE org_id = ? AND updated_at < ?").bind(orgId, now - A_DAY),
  ]);
}

/** The draft with this person’s own unsaved changes on top. */
export async function withPreview(member: Member, about: string, doc: SiteDoc): Promise<SiteDoc> {
  const row = await env.DB.prepare("SELECT data FROM site_previews WHERE org_id = ? AND user_id = ? AND about = ?").bind(...key(member, about)).first<{ data: string }>();
  if (!row) return doc;
  if (about === "look") return { ...doc, settings: JSON.parse(row.data) as SiteSettings };
  const { share: _, noindex: __, ...typed } = JSON.parse(row.data) as PageData;
  return { ...doc, pages: doc.pages.map((page) => (page.id === about ? { ...page, ...typed } : page)) };
}
