import { withdrawMemo } from "@/lib/platform/bookings/memos";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; memo: string }> }) => {
  const { org, id, memo } = await params;
  await withdrawMemo(await requireMember(request, org, "money"), id, memo);
  return reply({ ok: true });
});
