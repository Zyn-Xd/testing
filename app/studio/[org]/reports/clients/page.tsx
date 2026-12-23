import type { Metadata } from "next";
import Link from "next/link";
import { DownloadSheet, ReportViews } from "@/components/studio/report-views";
import { Badge, Empty, PageHead, tab, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { type Habit, habitNames, habitWords, keptShare } from "@/lib/platform/habits";
import { clientHabits } from "@/lib/platform/insights";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Client habits" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ show?: string | string[] }> };
const habits = Object.keys(habitNames) as Habit[];
const tones = { new: "good", regular: "plain", quiet: "warn", lost: "bad" } as const;

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org, "money");
  const { org } = member;
  const asked = (await searchParams).show;
  const show = habits.find((habit) => habit === asked);
  const clients = await clientHabits(member);
  const kept = keptShare(clients);
  const base = `/studio/${org.handle}`;
  const shown = clients.filter((client) => !show || client.habit === show);
  return (
    <>
      <PageHead title="Client habits" note="Who books, who has stopped, and who may need a call." />
      <ReportViews handle={org.handle} now="Clients" />
      {kept && <p className="mb-6 max-w-[70ch] text-xl leading-snug">{`${kept.before} ${kept.before === 1 ? "client" : "clients"} booked between one and two years ago. ${kept.kept} of them, ${Math.round((kept.kept / kept.before) * 100)}%, booked again in the last year.`}</p>}
      {clients.length === 0 ? <Empty><p>Clients show here once they have a confirmed booking.</p></Empty> : (
        <>
          <nav aria-label="Which clients" className="mb-3 flex flex-wrap gap-2">
            <Link href={`${base}/reports/clients`} aria-current={!show || undefined} className={tab}>All</Link>
            {habits.map((habit) => <Link key={habit} href={`${base}/reports/clients?show=${habit}`} aria-current={show === habit || undefined} className={tab}>{`${habitNames[habit]} (${clients.filter((client) => client.habit === habit).length})`}</Link>)}
          </nav>
          {show && <p className="mb-3 text-soft">{habitWords[show]}</p>}
          <Table label="Client habits" head={["Client", "Habit", "Last booking", "Usual gap", "Last 12 months", "Year before", "Fees, last 12 months"]}>
            {shown.map((client) => (
              <tr key={client.id}>
                <td><Link href={`${base}/clients/${client.id}`} className="font-semibold underline underline-offset-4">{client.name}</Link></td>
                <td><Badge tone={tones[client.habit]}>{habitNames[client.habit]}</Badge></td>
                <td className="whitespace-nowrap">{shortDay(client.last)}</td>
                <td className="whitespace-nowrap">{client.gap === null ? "One booking" : client.gap === 1 ? "1 day" : `${client.gap} days`}</td>
                <td className="tabular-nums">{client.lastYear}</td><td className="tabular-nums">{client.yearBefore}</td><td className="tabular-nums">{moneyText(client.fees, org.currency)}</td>
              </tr>
            ))}
          </Table>
          <div className="mt-3 flex justify-end"><DownloadSheet handle={org.handle} sheet="habits" /></div>
        </>
      )}
    </>
  );
}
