import { cancelKey } from "@/lib/platform/api/keys";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await cancelKey(await requireMember(request, org, "manage"), id);
  return reply({ ok: true });
});
