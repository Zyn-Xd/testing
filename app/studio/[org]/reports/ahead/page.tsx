import type { Metadata } from "next";
import Link from "next/link";
import { DownloadSheet, ReportViews } from "@/components/studio/report-views";
import { PageHead, Table } from "@/components/studio/ui";
import { monthName, monthOf } from "@/lib/format";
import { type MonthAhead, monthsAhead } from "@/lib/platform/insights";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Coming up" };
const kinds = [["confirmed", "Confirmed", "bg-rose"], ["option", "On option", "bg-[light-dark(#d98a00,#ffc04d)]"], ["enquiry", "Enquiries", "bg-line"]] as const;

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org, "money");
  const { org } = member;
  const { months, undated } = await monthsAhead(member);
  const money = (pence: number) => moneyText(pence, org.currency);
  const sum = (kind: (typeof kinds)[number][0]) => months.reduce((all, month) => all + month[`${kind}_fees`], 0);
  const whole = (month: MonthAhead) => kinds.reduce((all, [kind]) => all + month[`${kind}_fees`], 0);
  const most = Math.max(1, ...months.map(whole));
  return (
    <>
      <PageHead title="Coming up" note="Fees on bookings that start from today to the end of the sixth month." />
      <ReportViews handle={org.handle} now="Coming up" />
      <p className="mb-6 max-w-[70ch] text-xl leading-snug">{`${money(sum("confirmed"))} is confirmed. Another ${money(sum("option"))} is on option and ${money(sum("enquiry"))} has been asked about, which may not happen.`}</p>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-2">{kinds.map(([kind, name, colour]) => <li key={kind} className="flex items-center gap-2"><span aria-hidden className={`size-4 rounded ${colour}`} />{name}</li>)}</ul>
      <ol className="mb-8 grid gap-3">
        {months.map((month) => (
          <li key={month.month} className="grid items-center gap-x-4 sm:grid-cols-[150px_1fr_120px]">
            <span className="font-semibold">{monthName(monthOf(`${month.month}-01`))}</span>
            <span aria-hidden className="flex h-7 overflow-hidden rounded-md bg-card">{kinds.map(([kind, , colour]) => <span key={kind} className={colour} style={{ width: `${(month[`${kind}_fees`] / most) * 100}%` }} />)}</span>
            <span className="tabular-nums sm:text-right">{money(whole(month))}</span>
          </li>
        ))}
      </ol>
      <Table label="Coming up by month" head={["Month", "Confirmed", "Fees", "On option", "Fees", "Enquiries", "Fees"]}>
        {months.map((month) => <tr key={month.month}><td className="whitespace-nowrap">{monthName(monthOf(`${month.month}-01`))}</td>{kinds.flatMap(([kind]) => [<td key={kind} className="tabular-nums">{month[kind]}</td>, <td key={`${kind} fees`} className="tabular-nums">{money(month[`${kind}_fees`])}</td>])}</tr>)}
      </Table>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {undated.count > 0 && <p className="text-soft">{undated.count === 1 ? "One enquiry has" : `${undated.count} enquiries have`} no dates yet, worth {money(undated.fees)}. See them in <Link href={`/studio/${org.handle}/bookings?status=enquiry`} className="font-semibold underline underline-offset-4">Bookings</Link>.</p>}
        <DownloadSheet handle={org.handle} sheet="ahead" />
      </div>
    </>
  );
}
