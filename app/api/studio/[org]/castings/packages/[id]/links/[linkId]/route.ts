import { cancelLink } from "@/lib/platform/castings/packages";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; linkId: string }> }) => {
  const { org, id, linkId } = await params;
  await cancelLink(await requireMember(request, org, "write"), id, linkId);
  return reply({ ok: true });
});
