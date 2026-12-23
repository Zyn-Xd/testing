import { writeCsv } from "@/lib/platform/clients/csv";
import { readSearch } from "@/lib/platform/contracts/access";
import { todayIn } from "@/lib/platform/contracts/dates";
import { everyDocument } from "@/lib/platform/contracts/documents";
import { statusNames } from "@/lib/platform/contracts/types";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

/** The contracts list as a spreadsheet, with the same filters as the page. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "read");
  const found = await everyDocument(member, readSearch(Object.fromEntries(new URL(request.url).searchParams)));
  const csv = writeCsv([["Contract", "Client", "Model", "Status", "Signed", "Signers", "Last day to sign", "Ends"], ...found.map((d) => [d.title, d.client ?? "", d.model ?? "", statusNames[d.status], d.signed, d.signers, d.signBy ?? "", d.endsOn ?? ""])]);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="contracts-${todayIn(member.org.timezone)}.csv"`, "cache-control": "no-store" } });
});
