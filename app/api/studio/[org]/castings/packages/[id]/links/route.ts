import { createLink } from "@/lib/platform/castings/packages";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  return reply({ path: await createLink(member, id, await readJson(request, 1000)) }, 201);
});
