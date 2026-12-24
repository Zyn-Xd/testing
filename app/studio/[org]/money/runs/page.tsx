import Link from "next/link";
import { pageFrom } from "@/components/studio/money/parts";
import { Pages, toPage } from "@/components/studio/pages";
import { Badge, ButtonLink, Empty, PageHead, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { getApproval } from "@/lib/platform/money/approval";
import { listRuns } from "@/lib/platform/money/pay-runs";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Pay runs" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const page = pageFrom((await searchParams).page);
  const [{ rows, more }, { needed }] = await Promise.all([listRuns(org.id, page), getApproval(org.id)]);
  const base = `/studio/${org.handle}/money/runs`;
  return (
    <>
      <PageHead title="Pay runs" note="Pay several models at once, then record it in one go. The money itself moves at your bank, not here."><ButtonLink href={`${base}/approval`} look="quiet">{needed ? "Second person: on" : "Second person: off"}</ButtonLink><ButtonLink href={`${base}/new`}>Start a pay run</ButtonLink></PageHead>
      {rows.length ? (
        <Table label="Pay runs" head={["Reference", "Models", "Total", "Where it stands"]}>
          {rows.map((run) => (
            <tr key={run.id}>
              <td><Link href={`${base}/${run.id}`} className="font-semibold underline underline-offset-4 wrap-anywhere">{run.reference}</Link></td>
              <td className="tabular-nums">{run.people}</td>
              <td className="tabular-nums">{moneyText(run.total, org.currency)}</td>
              <td className="whitespace-nowrap"><Badge tone={run.state === "paid" ? "good" : "plain"}>{run.state === "paid" ? `paid ${shortDay(run.paid_on!)}` : "draft"}</Badge>{needed && run.state === "draft" && <> <Badge tone={run.approved ? "good" : "warn"}>{run.approved ? "approved" : "needs a second person"}</Badge></>}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty><p>None yet. Start one to see everyone who’s owed something, choose who to pay, and get a spreadsheet for your bank.</p></Empty>}
      <Pages page={page} more={more} to={toPage(base)} />
    </>
  );
}
