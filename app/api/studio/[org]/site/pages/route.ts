import { oneOf } from "@/lib/platform/input";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { both, slug } from "@/lib/platform/site/check";
import { clash, getDraft, insertPage, touched } from "@/lib/platform/site/data";
import { most } from "@/lib/platform/site/rules";
import { newPage } from "@/lib/platform/site/start";
import { templates } from "@/lib/platform/site/templates";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "manage");
  const input = await readJson(request, 2000);
  const address = slug(input.slug);
  const name = both(input.name, "The page’s name", 40, true);
  // `template` is a ready-made layout. Without one, the page starts with a single empty section of its kind.
  const ready = templates.filter((one) => one.kind !== "home");
  const layout = input.template === undefined ? null : ready.find((one) => one.id === oneOf(input.template, ready.map(({ id }) => id), "The layout"));
  const { pages } = await getDraft(member.org.id);
  const page = newPage(layout?.kind ?? oneOf(input.kind, ["about", "roster", "contact", "custom"] as const, "The kind of page"), address, name);
  if (layout) page.sections = layout.sections(pages);
  if (pages.length >= most.pages) throw new Refuse(409, `A website can have up to ${most.pages} pages.`);
  try {
    await env.DB.batch([insertPage(member.org.id, page, pages.length), touched(member.org.id), logged(member, "added a website page", page.name.en, page.id)]);
  } catch (error) {
    if (clash(error)) throw new Refuse(409, "Another page already has that address.");
    throw error;
  }
  return reply({ id: page.id }, 201);
});
