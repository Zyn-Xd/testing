import { csvFile } from "@/lib/platform/clients/csv";
import { readFilters } from "@/lib/platform/models/read";
import { todayIn } from "@/lib/platform/models/rules";
import { exportModels } from "@/lib/platform/models/spreadsheet";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

/** Everyone, or only the ones a search finds when the address has one. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  const { searchParams } = new URL(request.url);
  return csvFile(await exportModels(member, searchParams.size ? readFilters(searchParams) : null), `models-${todayIn(member.org.timezone)}`);
});
