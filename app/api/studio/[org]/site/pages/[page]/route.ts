import { whole } from "@/lib/platform/input";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { pageData, slug } from "@/lib/platform/site/check";
import { checkReferences, clash, getPage, pageJson, touched } from "@/lib/platform/site/data";
import { pageImages } from "@/lib/platform/site/rules";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; page: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { org, page } = await params;
  const member = await requireMember(request, org, "manage");
  return reply({ page: await getPage(member.org.id, page) });
});

export const PUT = route(async (request, { params }: Context) => {
  const { org: handle, page: id } = await params;
  const { org } = await requireMember(request, handle, "manage");
  const input = await readJson(request, 100_000);
  const page = await getPage(org.id, id);
  const sent = pageData(input);
  const data = await checkReferences(org.id, sent, pageImages(sent));
  const address = page.kind === "home" ? "" : input.slug === page.slug ? page.slug : slug(input.slug);
  let saved: { revision: number } | undefined;
  try {
    const [first] = await env.DB.batch<{ revision: number }>([
      env.DB.prepare("UPDATE site_pages SET slug = ?, data = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND org_id = ? AND revision = ? RETURNING revision").bind(address, pageJson(data), Date.now(), id, org.id, whole(input.revision, "The revision", 1, 1e9)),
      touched(org.id),
      // Runs only if the address changed. The newest page to leave an address is the one its old links lead to.
      env.DB.prepare("INSERT INTO site_moves (org_id, slug, page_id, moved_at) SELECT org_id, ?1, id, ?2 FROM site_pages WHERE id = ?3 AND org_id = ?4 AND slug <> ?1 AND ?1 <> '' ON CONFLICT (org_id, slug) DO UPDATE SET page_id = excluded.page_id, moved_at = excluded.moved_at").bind(page.slug, Date.now(), id, org.id),
    ]);
    saved = first.results[0];
  } catch (error) {
    if (clash(error)) throw new Refuse(409, "Another page already has that address.");
    throw error;
  }
  if (!saved) throw new Refuse(409, "Someone else has changed this page. Copy anything you want to keep, then reload to see the latest.");
  return reply(saved);
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, page: id } = await params;
  const member = await requireMember(request, org, "manage");
  const page = await getPage(member.org.id, id);
  if (page.kind === "home") throw new Refuse(409, "The home page can’t be deleted.");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM site_pages WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    touched(member.org.id),
    logged(member, "deleted a website page", page.name.en, id),
  ]);
  return reply({ ok: true });
});
