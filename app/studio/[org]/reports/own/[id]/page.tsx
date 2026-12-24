import { Result } from "@/components/studio/reports/result";
import { PrintButton } from "@/components/studio/print-button";
import { Press } from "@/components/studio/save-form";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { filterWords, getOwn } from "@/lib/platform/reports/own";
import { ROWS_SHOWN, runReport } from "@/lib/platform/reports/run";
import { specQuery } from "@/lib/platform/reports/spec";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Saved report" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const member = await pageMember(handle);
  const { org } = member;
  const report = await orMissing(getOwn(member, id));
  const { spec } = report;
  const [ran, about] = await Promise.all([runReport(member, spec, ROWS_SHOWN), filterWords(org.id, spec)]);
  const base = `/studio/${org.handle}/reports/own`;
  return (
    <>
      <PageHead title={report.name} note={report.shared ? (report.mine ? "Shared with the team" : `Shared by ${report.by ?? "someone who left"}`) : "Only you see this"}>
        <ButtonLink look="quiet" className="print:hidden" href={base}>All reports</ButtonLink>
        {report.mayChange && <ButtonLink look="quiet" className="print:hidden" href={`${base}/new?id=${id}`}>Change</ButtonLink>}
      </PageHead>
      {report.partly && <p className="mb-6 text-soft">Parts of this report aren’t shown, because of your role.</p>}
      <Result spec={spec} ran={ran} currency={org.currency} about={about} />
      <div className="mt-6 flex flex-wrap items-center gap-2 print:hidden">
        <ButtonLink look="quiet" href={`/api/studio/${org.handle}/reports/own/run?${specQuery(spec)}`} download>Spreadsheet</ButtonLink>
        <PrintButton quiet />
        {report.mayChange && <Press path={`${org.handle}/reports/own/${id}`} ask={`Delete this report?${report.shared ? " It goes for the whole team." : ""} What it counts stays as it is.`} then={base}>Delete</Press>}
      </div>
    </>
  );
}
