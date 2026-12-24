import { inviteClient } from "@/lib/platform/client-area/accounts";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; client: string }> }) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "write");
  return reply({ path: await inviteClient(member, client, await readJson(request, 2000)) }, 201);
});
