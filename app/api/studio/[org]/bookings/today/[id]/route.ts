import { requireMember } from "@/lib/platform/session";
import { removeStep } from "@/lib/platform/shoots/on-the-day";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await removeStep(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
