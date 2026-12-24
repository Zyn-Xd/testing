import Link from "next/link";
import type { ReactNode } from "react";
import { PrintButton } from "@/components/studio/print-button";
import { ReportViews } from "@/components/studio/report-views";
import { Card, Empty, PageHead, tab, Table } from "@/components/studio/ui";
import { monthName, monthOf } from "@/lib/format";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { reportYears } from "@/lib/platform/reports";
import { type Compared, yearReview } from "@/lib/platform/reports/review";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Year in review" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ year?: string | string[] }> };
const TOP = 5;

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org, "money");
  const { org } = member;
  const { years, year } = reportYears(member, (await searchParams).year);
  const { report, before, compared, until, untilBefore, best, quiet } = await yearReview(member, year);
  const base = `/studio/${org.handle}`;
  const money = (pence: number) => moneyText(pence, org.currency);
  const text = (fact: Compared, value: number) => (fact.money ? money(value) : String(value));
  const change = (fact: Compared) => {
    const by = fact.now - fact.before;
    return by === 0 ? "The same" : `${by > 0 ? "Up" : "Down"} ${text(fact, Math.abs(by))}${fact.percent === null ? "" : `, or ${Math.abs(fact.percent)}%`}`;
  };
  const top = Math.max(1, ...report.months.map((m) => m.invoiced), ...before.months.map((m) => m.invoiced));
  const [clients, models] = [report.clients.filter((c) => c.invoiced > 0 || c.bookings > 0).slice(0, TOP), report.models.slice(0, TOP)];
  const nothing = compared.every(({ now, before: then }) => !now && !then);
  const List = ({ title, children }: { title: string; children: ReactNode }) => <Card title={title}><ol className="grid gap-2">{children}</ol></Card>;
  const Line = ({ href, name, what }: { href: string | null; name: string; what: string }) => <li className="flex flex-wrap justify-between gap-x-4">{href ? <Link href={href} className="font-semibold wrap-anywhere underline underline-offset-4">{name}</Link> : <span className="font-semibold">{name}</span>}<span className="tabular-nums">{what}</span></li>;
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return (
    <>
      <PageHead title={`${year} in review`} note={until ? `So far, up to ${shortDay(until)}, beside the same days of ${year - 1}.` : `The whole year, beside ${year - 1}.`}><span className="print:hidden"><PrintButton quiet /></span></PageHead>
      <ReportViews handle={org.handle} now="Year in review" />
      <nav aria-label="Year" className="mb-6 flex flex-wrap gap-1 print:hidden">{years.slice(0, 5).map((n) => <Link key={n} href={`${base}/reports/review?year=${n}`} aria-current={n === year ? "page" : undefined} className={tab}>{n}</Link>)}</nav>
      {nothing ? <Empty><p>{`There is nothing to look back on in ${year} or ${year - 1} yet. Confirmed bookings and issued invoices show here.`}</p></Empty> : (
        <div className="grid gap-8">
          {best && <p className="max-w-[70ch] text-xl leading-snug">{`${monthName(monthOf(`${best.month}-01`))} was the ${until ? "busiest month so far" : "busiest month"}, with ${count(best.days, "model day")}${until?.startsWith(best.month) ? " booked" : ""} and ${money(best.invoiced)} invoiced.`}</p>}
          <section>
            <h2 className="mb-3 text-2xl">Beside the year before</h2>
            <Table label="Beside the year before" head={["", until ? `${year}, to ${shortDay(until).slice(0, -5)}` : String(year), until ? `${year - 1}, to ${shortDay(untilBefore).slice(0, -5)}` : String(year - 1), "Change"]}>
              {compared.map((fact) => <tr key={fact.key}><th scope="row" className="font-semibold">{fact.name}</th><td className="whitespace-nowrap tabular-nums">{text(fact, fact.now)}</td><td className="whitespace-nowrap tabular-nums">{text(fact, fact.before)}</td><td className="whitespace-nowrap">{change(fact)}</td></tr>)}
            </Table>
            <p className="mt-3 text-soft">A booking counts if it is confirmed or done and any of it falls in that time. Money is from issued invoices, before tax, less credit notes.</p>
          </section>
          <section>
            <h2 className="mb-3 text-2xl">Invoiced by month</h2>
            <p className="mb-3 flex flex-wrap gap-x-5"><span className="flex items-center gap-2"><span aria-hidden className="size-4 rounded bg-rose" />{year}</span><span className="flex items-center gap-2"><span aria-hidden className="size-4 rounded bg-line" />{year - 1}</span></p>
            <ol aria-hidden className="mb-5 grid gap-2">
              {report.months.map((month, i) => (
                <li key={month.month} className="grid items-center gap-x-4 sm:grid-cols-[110px_1fr]">
                  <span className="font-semibold">{monthName(monthOf(`${month.month}-01`)).split(" ")[0]}</span>
                  <span className="grid gap-0.5">{([[month.invoiced, "bg-rose"], [before.months[i].invoiced, "bg-line"]] as const).map(([value, colour]) => <span key={colour} className={`block h-3 rounded-sm ${colour}`} style={{ width: `${(Math.max(0, value) / top) * 100}%` }} />)}</span>
                </li>
              ))}
            </ol>
            <Table label="Both years by month" head={["Month", `Invoiced ${year}`, `Invoiced ${year - 1}`, `Bookings ${year}`, `Bookings ${year - 1}`]}>
              {report.months.map((month, i) => <tr key={month.month}><td>{monthName(monthOf(`${month.month}-01`)).split(" ")[0]}</td>{[money(month.invoiced), money(before.months[i].invoiced), month.bookings, before.months[i].bookings].map((value, n) => <td key={n} className="whitespace-nowrap tabular-nums">{value}</td>)}</tr>)}
            </Table>
          </section>
          <div className="grid items-start gap-5 md:grid-cols-2">
            {clients.length > 0 && <List title="Clients who brought the most">{clients.map((c) => <Line key={c.id ?? c.name} href={c.id && `${base}/clients/${c.id}`} name={c.name} what={`${money(c.invoiced)}, ${count(c.bookings, "booking")}`} />)}</List>}
            {models.length > 0 && <List title={until ? "Models booked the most" : "Models who worked the most"}>{models.map((m) => <Line key={m.id} href={`${base}/models/${m.id}`} name={m.name} what={`${count(m.days, "day")}, ${money(m.earned)}`} />)}</List>}
            {quiet.length > 0 && <List title={`Booked in ${year - 1}, not since`}>{quiet.map((c) => <Line key={c.id} href={`${base}/clients/${c.id}`} name={c.name} what={count(c.bookings, "booking")} />)}</List>}
          </div>
          <p className="text-soft print:hidden">Everything behind this is in <Link href={`${base}/reports?year=${year}`} className="font-semibold underline underline-offset-4">{`the report for ${year}`}</Link>, with spreadsheets.</p>
        </div>
      )}
    </>
  );
}
