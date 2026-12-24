import { deleteMotherPayout } from "@/lib/platform/money/mothers";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; payout: string }> }) => {
  const { org, id, payout } = await params;
  await deleteMotherPayout(await requireMember(request, org, "money"), id, payout);
  return reply({ ok: true });
});
