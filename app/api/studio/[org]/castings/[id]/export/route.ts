import { castingCsv } from "@/lib/platform/castings/export";
import { csvFile } from "@/lib/platform/clients/csv";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return csvFile(await castingCsv((await requireMember(request, org, "read")).org.id, id), "casting");
});
