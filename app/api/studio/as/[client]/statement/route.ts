import { needMoney, requireClient } from "@/lib/platform/client-area/visit";
import { csvFile } from "@/lib/platform/clients/csv";
import { clientStatements, statementCsv, statementDays } from "@/lib/platform/money/client-statement";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ client: string }> }) => {
  const { org_id, client_id, today } = needMoney(await requireClient(request, (await params).client));
  const query = new URL(request.url).searchParams;
  const { from, to } = statementDays(query.get("from"), query.get("to"), today);
  return csvFile(statementCsv(await clientStatements(org_id, client_id, from, to), from, to), `statement-${to}`);
});
