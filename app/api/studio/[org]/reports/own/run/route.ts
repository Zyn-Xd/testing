import { csvFile } from "@/lib/platform/clients/csv";
import { can } from "@/lib/platform/permissions";
import { reportFile } from "@/lib/platform/reports/run";
import { readSpec } from "@/lib/platform/reports/spec";
import { requireMember } from "@/lib/platform/session";
import { Refuse, route } from "@/lib/server/http";

/** The report in the address, as a spreadsheet. Amounts are left out for people who don't see money. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "read");
  const read = readSpec(new URL(request.url).searchParams, can(member.role, "money"));
  if (!read) throw new Refuse(404, "There is no such report.");
  return csvFile(await reportFile(member, read.spec), `${read.spec.subject}-report`);
});
