import { csvFile } from "@/lib/platform/clients/csv";
import { todayIn } from "@/lib/platform/models/rules";
import { exportModels } from "@/lib/platform/models/spreadsheet";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  return csvFile(await exportModels(member), `models-${todayIn(member.org.timezone)}`);
});
