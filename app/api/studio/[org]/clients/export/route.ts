import { csvFile } from "@/lib/platform/clients/csv";
import { exportCsv } from "@/lib/platform/clients/spreadsheet";
import { readFilters, todayIn } from "@/lib/platform/clients/queries";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "read");
  const { filtered, filters } = readFilters(Object.fromEntries(new URL(request.url).searchParams));
  return csvFile(await exportCsv(member, filtered ? filters : undefined), `clients-${todayIn(member.org)}`);
});
