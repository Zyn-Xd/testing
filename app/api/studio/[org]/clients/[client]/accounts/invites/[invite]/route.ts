import { cancelClientInvite } from "@/lib/platform/client-area/accounts";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; client: string; invite: string }> }) => {
  const { org, client, invite } = await params;
  await cancelClientInvite(await requireMember(request, org, "write"), client, invite);
  return reply({ ok: true });
});
