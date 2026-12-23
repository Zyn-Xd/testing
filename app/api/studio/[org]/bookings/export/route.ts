import { todayIn } from "@/lib/platform/bookings/days";
import { filtersFrom } from "@/lib/platform/bookings/input";
import { bookingsCsv } from "@/lib/platform/bookings/spreadsheet";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

/** The bookings list as a spreadsheet, with the same filters as the page. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "read");
  return new Response(await bookingsCsv(member, filtersFrom(request)), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="bookings-${todayIn(member.org.timezone)}.csv"`, "cache-control": "no-store" },
  });
});
