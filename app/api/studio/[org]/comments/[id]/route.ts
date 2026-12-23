import { removeComment } from "@/lib/platform/comments";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await removeComment(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
