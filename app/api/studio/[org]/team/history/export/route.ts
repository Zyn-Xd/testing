import { todayIn } from "@/lib/platform/bookings/days";
import { requireMember } from "@/lib/platform/session";
import { historyCsv, readFilter } from "@/lib/platform/team/history";
import { route } from "@/lib/server/http";

/** The history as a spreadsheet, with the same filters as the page. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const { org } = await requireMember(request, (await params).org, "manage");
  const csv = await historyCsv(org, readFilter(Object.fromEntries(new URL(request.url).searchParams)));
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="history-${todayIn(org.timezone)}.csv"`, "cache-control": "no-store" } });
});
