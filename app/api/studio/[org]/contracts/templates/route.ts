import { pageNumber } from "@/lib/platform/contracts/access";
import { createTemplate, listTemplates } from "@/lib/platform/contracts/templates";
import { MOST_JSON } from "@/lib/platform/contracts/types";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "read");
  const query = new URL(request.url).searchParams;
  return reply(await listTemplates(member, { search: query.get("q")?.slice(0, 100), archived: query.get("archived") === "1", page: pageNumber(query.get("page")) }));
});

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply(await createTemplate(member, await readJson(request, MOST_JSON)), 201);
});
