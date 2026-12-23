import { oneOf } from "@/lib/platform/input";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { both, slug } from "@/lib/platform/site/check";
import { clash, getDraft, insertPage, touched } from "@/lib/platform/site/data";
import { most } from "@/lib/platform/site/rules";
import { newPage } from "@/lib/platform/site/start";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "manage");
  const input = await readJson(request, 2000);
  const page = newPage(oneOf(input.kind, ["about", "roster", "contact", "custom"] as const, "The kind of page"), slug(input.slug), both(input.name, "The page’s name", 40, true));
  const { pages } = await getDraft(member.org.id);
  if (pages.length >= most.pages) throw new Refuse(409, `A website can have up to ${most.pages} pages.`);
  try {
    await env.DB.batch([insertPage(member.org.id, page, pages.length), touched(member.org.id), logged(member, "added a website page", page.name.en, page.id)]);
  } catch (error) {
    if (clash(error)) throw new Refuse(409, "Another page already has that address.");
    throw error;
  }
  return reply({ id: page.id }, 201);
});
