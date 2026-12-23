import { getTemplate, saveTemplate } from "@/lib/platform/contracts/templates";
import { MOST_JSON } from "@/lib/platform/contracts/types";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  return reply(await getTemplate(await requireMember(request, org, "read"), id));
});

export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  return reply(await saveTemplate(member, id, await readJson(request, MOST_JSON)));
});
