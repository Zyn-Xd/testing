import { deleteCharge } from "@/lib/platform/money/charges";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await deleteCharge(await requireMember(request, org, "money"), id);
  return reply({ ok: true });
});
