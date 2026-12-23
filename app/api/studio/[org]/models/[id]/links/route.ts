import { makeModelLink } from "@/lib/platform/models/own-page";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  return reply({ path: await makeModelLink(member, id, (await readJson(request, 1000)).until) }, 201);
});
