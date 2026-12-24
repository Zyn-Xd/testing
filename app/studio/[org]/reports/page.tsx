import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ReportViews } from "@/components/studio/report-views";
import { Card, PageHead, tab, Table } from "@/components/studio/ui";
import { monthName, monthOf } from "@/lib/format";
import { moneyText } from "@/lib/platform/money";
import { reportYears, yearReport } from "@/lib/platform/reports";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Reports" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ year?: string | string[] }> };
const link = "font-semibold underline underline-offset-4";

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org, "money");
  const { org } = member;
  const { years, year } = reportYears(member, (await searchParams).year);
  const { months, clients, models, outcomes, finding, mothers } = await yearReport(member, year);
  const base = `/studio/${org.handle}`;
  const money = (pence: number) => moneyText(pence, org.currency);
  const total = (key: "bookings" | "days" | "invoiced" | "commission") => months.reduce((sum, month) => sum + month[key], 0);
  const decided = outcomes.won + outcomes.lost;
  const Section = ({ title, sheet, children }: { title: string; sheet: string; children: ReactNode }) => (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{title}</h2><a href={`/api/studio/${org.handle}/reports/${sheet}?year=${year}`} download className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Download as a spreadsheet</a></div>
      {children}
    </section>
  );
  return (
    <>
      <PageHead title={`Reports for ${year}`} note="Money is from issued invoices, before tax, with credit notes taken off." />
      <ReportViews handle={org.handle} now="Year by year" />
      <nav aria-label="Year" className="mb-6 flex flex-wrap gap-1">{years.slice(0, 5).map((n) => <Link key={n} href={`${base}/reports?year=${n}`} aria-current={n === year ? "page" : undefined} className={tab}>{n}</Link>)}</nav>
      <div className="grid gap-8">
        <Card title="The year in short">
          <p className="max-w-[70ch] text-xl leading-snug">
            {total("bookings")} confirmed {total("bookings") === 1 ? "booking" : "bookings"} and {total("days")} model {total("days") === 1 ? "day" : "days"}. You invoiced {money(total("invoiced"))} and earned {money(total("commission"))} of it in commission.{mothers > 0 && ` Mother agencies get ${money(mothers)}, which comes out of that.`}
          </p>
          <p className="mt-3 max-w-[70ch] text-soft">
            {outcomes.asked === 0 ? "No enquiries were added this year." : `Of ${outcomes.asked} ${outcomes.asked === 1 ? "enquiry" : "enquiries"} added this year, ${outcomes.won} went ahead, ${outcomes.lost} ${outcomes.lost === 1 ? "was" : "were"} cancelled and ${outcomes.open} ${outcomes.open === 1 ? "is" : "are"} still open.${decided ? ` That is ${Math.round((outcomes.won / decided) * 100)}% of those decided.` : ""}`}
          </p>
          {finding.castings > 0 && <p className="mt-3 max-w-[70ch] text-soft">{`You ran ${finding.castings} ${finding.castings === 1 ? "casting" : "castings"} and put models forward ${finding.put_forward} ${finding.put_forward === 1 ? "time" : "times"}. Clients chose them ${finding.chosen} ${finding.chosen === 1 ? "time" : "times"}${finding.put_forward ? `, or ${Math.round((finding.chosen / finding.put_forward) * 100)}%` : ""}.`}</p>}
          {finding.applied > 0 && <p className="mt-3 max-w-[70ch] text-soft">{`${finding.applied} ${finding.applied === 1 ? "person" : "people"} applied from your website and you accepted ${finding.accepted}.`}</p>}
        </Card>
        <Section title="By model" sheet="models">
          {models.length ? (
            <Table label="By model" head={["Model", "Bookings", "Days", "Earned", "Your commission", "Their share"]}>
              {models.map((m) => <tr key={m.id}><td><Link href={`${base}/models/${m.id}`} className={link}>{m.name}</Link></td><Cells of={[m.bookings, m.days, money(m.earned), money(m.commission), money(m.share)]} /></tr>)}
            </Table>
          ) : <p className="text-soft">Nobody worked or was invoiced for this year.</p>}
        </Section>
        <Section title="By client" sheet="clients">
          {clients.length ? (
            <Table label="By client" head={["Client", "Bookings", "Invoiced"]}>
              {clients.map((c) => <tr key={c.id ?? c.name}><td>{c.id ? <Link href={`${base}/clients/${c.id}`} className={link}>{c.name}</Link> : c.name}</td><Cells of={[c.bookings, money(c.invoiced)]} /></tr>)}
            </Table>
          ) : <p className="text-soft">No clients booked or were invoiced this year.</p>}
        </Section>
        <Section title="By month" sheet="months">
          <Table label="By month" head={["Month", "Bookings", "Model days", "Invoiced", "Your commission"]}>
            {months.map((m) => <tr key={m.month}><td className="whitespace-nowrap">{monthName(monthOf(`${m.month}-01`))}</td><Cells of={[m.bookings, m.days, money(m.invoiced), money(m.commission)]} /></tr>)}
          </Table>
          <p className="mt-3 text-soft">A booking counts in the month it starts. A model day is one model working one day.</p>
        </Section>
      </div>
    </>
  );
}
const Cells = ({ of }: { of: ReactNode[] }) => of.map((value, i) => <td key={i} className="tabular-nums">{value}</td>);
