import { csvFile } from "@/lib/platform/clients/csv";
import { taxCsv, taxPeriod } from "@/lib/platform/money/tax";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const { org } = await requireMember(request, (await params).org, "money");
  const query = new URL(request.url).searchParams;
  const period = taxPeriod(org, query.get("from"), query.get("to"));
  return csvFile(await taxCsv(org, period), `tax-${period.from}-to-${period.to}`);
});
