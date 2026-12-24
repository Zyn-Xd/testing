import { removeHours } from "@/lib/platform/bookings/timesheet";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; line: string }> }) => {
  const { org, id, line } = await params;
  await removeHours(await requireMember(request, org, "write"), id, line);
  return reply({ ok: true });
});
