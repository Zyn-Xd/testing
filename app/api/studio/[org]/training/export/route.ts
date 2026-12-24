import { todayIn } from "@/lib/platform/bookings/days";
import { csvFile } from "@/lib/platform/clients/csv";
import { requireMember } from "@/lib/platform/session";
import { progressCsv } from "@/lib/platform/training/given";
import { route } from "@/lib/server/http";

/** Everyone's progress, or with ?guide= only for one guide. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  return csvFile(await progressCsv(member, new URL(request.url).searchParams.get("guide")), `training-${todayIn(member.org.timezone)}`);
});
