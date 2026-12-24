import { csvFile } from "@/lib/platform/clients/csv";
import { runCsv } from "@/lib/platform/money/pay-runs";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return csvFile(await runCsv(await requireMember(request, org, "money"), id), "pay-run");
});
