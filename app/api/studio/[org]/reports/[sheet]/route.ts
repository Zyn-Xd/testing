import { reportCsv, reportYears } from "@/lib/platform/reports";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string; sheet: string }> }) => {
  const { org, sheet } = await params;
  const member = await requireMember(request, org, "money");
  const { year } = reportYears(member, new URL(request.url).searchParams.get("year"));
  const csv = await reportCsv(member, sheet, year);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${sheet}-${year}.csv"`, "cache-control": "no-store" } });
});
