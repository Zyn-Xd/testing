import type { Metadata } from "next";
import Link from "next/link";
import { DownloadSheet, ReportViews } from "@/components/studio/report-views";
import { Empty, PageHead, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { modelResults } from "@/lib/platform/insights";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "How models did" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org, "money");
  const { org } = member;
  const models = await modelResults(member);
  const idle = models.filter((model) => model.days === 0 && !model.next_on);
  const base = `/studio/${org.handle}`;
  return (
    <>
      <PageHead title="How models did" note="The last 12 months, for models who are active now." />
      <ReportViews handle={org.handle} now="Models" />
      {models.length === 0 ? <Empty><p>Add models first, then their work shows here.</p></Empty> : (
        <>
          {idle.length > 0 && <p className="mb-6 max-w-[70ch] text-xl leading-snug">{`${idle.length} of ${models.length} had no work and have nothing booked: ${idle.slice(0, 6).map((model) => model.name).join(", ")}${idle.length > 6 ? ` and ${idle.length - 6} more` : ""}.`}</p>}
          <Table label="How models did" head={["Model", "Bookings", "Days", "Fees", "Put forward", "Chosen", "Days away", "Last worked", "Next booking"]}>
            {models.map((model) => (
              <tr key={model.id}>
                <td><Link href={`${base}/models/${model.id}`} className="font-semibold underline underline-offset-4">{model.name}</Link></td>
                <td className="tabular-nums">{model.bookings}</td><td className="tabular-nums">{model.days}</td><td className="tabular-nums">{moneyText(model.fees, org.currency)}</td>
                <td className="tabular-nums">{model.put_forward}</td><td className="whitespace-nowrap tabular-nums">{model.put_forward ? `${model.chosen}, or ${Math.round((model.chosen / model.put_forward) * 100)}%` : "0"}</td>
                <td className="tabular-nums">{model.away}</td><td className="whitespace-nowrap">{model.last_on ? shortDay(model.last_on) : "Not yet"}</td><td className="whitespace-nowrap">{model.next_on ? shortDay(model.next_on) : "None"}</td>
              </tr>
            ))}
          </Table>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-soft">Fees are the full fee on each booking they worked on, as agreed. Days away are days they said they couldn’t work.</p><DownloadSheet handle={org.handle} sheet="results" /></div>
        </>
      )}
    </>
  );
}
