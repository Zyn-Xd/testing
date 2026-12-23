import { inviteToCasting } from "@/lib/platform/castings/invites";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  return reply({ invited: await inviteToCasting(member, id, await readJson(request, 20_000)) }, 201);
});
