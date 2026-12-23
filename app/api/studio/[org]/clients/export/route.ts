import { exportCsv } from "@/lib/platform/clients/spreadsheet";
import { todayIn } from "@/lib/platform/clients/queries";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "read");
  return new Response(await exportCsv(member), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="clients-${todayIn(member.org)}.csv"`, "cache-control": "no-store" },
  });
});
