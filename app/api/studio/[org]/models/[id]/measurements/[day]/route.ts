import { removeMeasurements } from "@/lib/platform/models/records";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; day: string }> }) => {
  const { org, id, day } = await params;
  await removeMeasurements(await requireMember(request, org, "write"), id, day);
  return reply({ ok: true });
});
