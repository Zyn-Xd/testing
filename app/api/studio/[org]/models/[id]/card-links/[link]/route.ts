import { cancelCardLink } from "@/lib/platform/models/cards";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; link: string }> }) => {
  const { org, id, link } = await params;
  await cancelCardLink(await requireMember(request, org, "write"), id, link);
  return reply({ ok: true });
});
