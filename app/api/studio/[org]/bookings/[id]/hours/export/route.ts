import { hoursCsv } from "@/lib/platform/bookings/timesheet";
import { csvFile } from "@/lib/platform/clients/csv";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return csvFile(await hoursCsv(await requireMember(request, org, "read"), id), "hours");
});
