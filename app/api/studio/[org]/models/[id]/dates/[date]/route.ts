import { removeDates } from "@/lib/platform/models/records";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; date: string }> }) => {
  const { org, id, date } = await params;
  await removeDates(await requireMember(request, org, "write"), id, date);
  return reply({ ok: true });
});
