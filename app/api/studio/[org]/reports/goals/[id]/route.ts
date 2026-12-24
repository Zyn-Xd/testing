import { removeGoal } from "@/lib/platform/reports/goals";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await removeGoal(await requireMember(request, org, "manage"), id);
  return reply({ ok: true });
});
