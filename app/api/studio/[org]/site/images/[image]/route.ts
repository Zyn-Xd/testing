import { text } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; image: string }> };
const missing = () => new Refuse(404, "That photo doesn’t exist.");

/** Changes the description. It shows on the live site straight away. */
export const PUT = route(async (request, { params }: Context) => {
  const { org: handle, image } = await params;
  const { org } = await requireMember(request, handle, "manage");
  const input = await readJson(request, 2000);
  const saved = await env.DB.prepare("UPDATE site_images SET alt_en = ?, alt_fr = ? WHERE id = ? AND org_id = ? RETURNING id").bind(text(input.alt_en, "The description", 250), text(input.alt_fr, "The description in French", 250, false), image, org.id).first();
  if (!saved) throw missing();
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org: handle, image } = await params;
  const { org } = await requireMember(request, handle, "manage");
  if (!(await env.DB.prepare("SELECT 1 AS ok FROM site_images WHERE id = ? AND org_id = ?").bind(image, org.id).first())) throw missing();
  // Ids are random and appear in the saved text exactly when a photo is used.
  const deleted = await env.DB.prepare(
    `DELETE FROM site_images WHERE id = ?1 AND org_id = ?2
      AND NOT EXISTS (SELECT 1 FROM site_pages WHERE org_id = ?2 AND instr(data, ?1))
      AND NOT EXISTS (SELECT 1 FROM site_posts WHERE org_id = ?2 AND image = ?1)
      AND NOT EXISTS (SELECT 1 FROM sites WHERE org_id = ?2 AND instr(settings, ?1))
      AND NOT EXISTS (SELECT 1 FROM sites s JOIN site_versions v ON v.id = s.live_version WHERE s.org_id = ?2 AND instr(v.doc, ?1)) RETURNING id`,
  ).bind(image, org.id).first();
  if (!deleted) throw new Refuse(409, "This photo is used on the website. Take it out of its pages, its news or the logo, publish, then delete it.");
  return reply({ ok: true });
});
