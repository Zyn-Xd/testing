import { getCore } from "@/lib/platform/core";
import { clientStatements, statementCsv, statementDays } from "@/lib/platform/money/client-statement";
import { todayFor } from "@/lib/platform/money/settings";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string; client: string }> }) => {
  const { org: handle, client: id } = await params;
  const { org } = await requireMember(request, handle, "money");
  const client = await getCore("clients", org.id, id);
  const query = new URL(request.url).searchParams;
  const { from, to } = statementDays(query.get("from"), query.get("to"), todayFor(org));
  const csv = statementCsv(await clientStatements(org.id, client.id, from, to), from, to);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="statement-${to}.csv"`, "cache-control": "no-store" } });
});
