import { object, oneOf, whole } from "@/lib/platform/input";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { siteSettings } from "@/lib/platform/site/check";
import { checkReferences, clash, getDraft, insertPage } from "@/lib/platform/site/data";
import { layouts, newSite } from "@/lib/platform/site/start";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

/** Starts the site with a first draft. */
export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "manage");
  const { layout = "agency" } = await readJson(request, 500);
  const { settings, pages } = newSite(member.org, oneOf(layout, layouts.map((one) => one.id), "The layout"));
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO sites (org_id, settings, updated_at) VALUES (?, ?, ?)").bind(member.org.id, JSON.stringify(settings), Date.now()),
      ...pages.map((page, i) => insertPage(member.org.id, page, i)),
      logged(member, "started", "Website"),
    ]);
  } catch (error) {
    if (clash(error)) throw new Refuse(409, "The website has already been started.");
    throw error;
  }
  return reply({ ok: true }, 201);
});

/** Saves the look and the public details. */
export const PUT = route(async (request, { params }: Context) => {
  const { org } = await requireMember(request, (await params).org, "manage");
  const input = await readJson(request);
  const revision = whole(input.revision, "The revision", 1, 1e9);
  const settings = siteSettings(object(input.settings));
  await getDraft(org.id);
  if (settings.logo) await checkReferences(org.id, { sections: [] }, [settings.logo]);
  const saved = await env.DB.prepare("UPDATE sites SET settings = ?, revision = revision + 1, updated_at = ? WHERE org_id = ? AND revision = ? RETURNING revision").bind(JSON.stringify(settings), Date.now(), org.id, revision).first<{ revision: number }>();
  if (!saved) throw new Refuse(409, "The website changed since you opened this page. Reload to see the latest, then make your change again.");
  return reply(saved);
});
