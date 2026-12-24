import { invoiceOvertime } from "@/lib/platform/bookings/timesheet";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await invoiceOvertime(await requireMember(request, org, "money"), id) }, 201);
});
