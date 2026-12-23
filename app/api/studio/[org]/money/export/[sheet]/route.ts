import { sheetCsv } from "@/lib/platform/money/exports";
import { todayFor } from "@/lib/platform/money/settings";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string; sheet: string }> }) => {
  const { org, sheet } = await params;
  const member = await requireMember(request, org, "money");
  const year = new URL(request.url).searchParams.get("year") ?? "";
  const csv = await sheetCsv(member.org.id, sheet, year, todayFor(member.org));
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${sheet}${year && `-${year}`}.csv"`, "cache-control": "no-store" } });
});
