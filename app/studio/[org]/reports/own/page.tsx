import Link from "next/link";
import { ReportViews } from "@/components/studio/report-views";
import { Badge, ButtonLink, Empty, PageHead, Table } from "@/components/studio/ui";
import { can } from "@/lib/platform/permissions";
import { listOwn } from "@/lib/platform/reports/own";
import { subjectOf } from "@/lib/platform/reports/subjects";
import { pageMember } from "@/lib/platform/session";
import { dateText } from "@/lib/platform/team/time";

export const metadata = { title: "Your own reports" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org);
  const { org, role } = member;
  const reports = await listOwn(member);
  const base = `/studio/${org.handle}/reports/own`;
  return (
    <>
      <PageHead title="Your own reports" note="Choose what to count, save it, and it’s up to date each time you open it."><ButtonLink href={`${base}/new`} look="red">Make a report</ButtonLink></PageHead>
      <ReportViews handle={org.handle} now="Your own" money={can(role, "money")} />
      {reports.length ? (
        <Table label="Saved reports" head={["Name", "About", "Who sees it", "Last changed"]}>
          {reports.map((report) => (
            <tr key={report.id}>
              <td className="min-w-48"><Link href={`${base}/${report.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{report.name}</Link></td>
              <td>{subjectOf(report.spec.subject).name}</td>
              <td>{report.shared ? <Badge tone="good">{report.mine ? "The team" : `The team, from ${report.by ?? "someone who left"}`}</Badge> : <Badge>Only you</Badge>}</td>
              <td className="whitespace-nowrap">{dateText(report.updated_at, org.timezone)}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty><p>Nothing saved yet. Make a report about bookings, models, clients or castings, then give it a name to keep it.</p></Empty>}
    </>
  );
}
