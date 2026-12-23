import { csvFile } from "@/lib/platform/clients/csv";
import { exportCsv } from "@/lib/platform/clients/spreadsheet";
import { todayIn } from "@/lib/platform/clients/queries";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "read");
  return csvFile(await exportCsv(member), `clients-${todayIn(member.org)}`);
});
