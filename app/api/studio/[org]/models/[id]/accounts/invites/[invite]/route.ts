import { cancelModelInvite } from "@/lib/platform/me/accounts";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; invite: string }> }) => {
  const { org, id, invite } = await params;
  await cancelModelInvite(await requireMember(request, org, "write"), id, invite);
  return reply({ ok: true });
});
