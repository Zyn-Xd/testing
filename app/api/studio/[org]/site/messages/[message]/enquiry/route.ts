import { requireMember } from "@/lib/platform/session";
import { turnIntoEnquiry } from "@/lib/platform/site/messages";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; message: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, message } = await params;
  const member = await requireMember(request, org, "manage");
  return reply(await turnIntoEnquiry(member, message, await readJson(request, 2000)), 201);
});
