import { csvFile } from "@/lib/platform/clients/csv";
import { requireMember } from "@/lib/platform/session";
import { readTravelAsk, travelCsv } from "@/lib/platform/shoots/travel-list";
import { route } from "@/lib/server/http";

/** The travel list as a spreadsheet, for the same days and model as the page. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "read");
  const asked = readTravelAsk(member, Object.fromEntries(new URL(request.url).searchParams));
  return csvFile(await travelCsv(member, asked), `travel-${asked.from}-to-${asked.to}`);
});
