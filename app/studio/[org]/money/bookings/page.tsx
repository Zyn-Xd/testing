import Link from "next/link";
import { pageFrom } from "@/components/studio/money/parts";
import { Pages, toPage } from "@/components/studio/pages";
import { Pick } from "@/components/studio/pick";
import { Button, Card, Empty, PageHead, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { leftFrom, listProfit } from "@/lib/platform/money/profit";
import { todayFor } from "@/lib/platform/money/settings";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "What bookings made" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string; year?: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const query = await searchParams;
  const page = pageFrom(query.page);
  const year = typeof query.year === "string" && /^20\d\d$/.test(query.year) ? query.year : "";
  const { rows, more } = await listProfit(org, year, page);
  const money = (amount: number) => moneyText(amount, org.currency);
  const base = `/studio/${org.handle}/money/bookings`;
  const now = Number(todayFor(org).slice(0, 4));
  return (
    <>
      <PageHead title="What bookings made" note="What was invoiced for each, less what models get and what you spent on it. Before tax." />
      <Card className="mb-5"><form className="flex flex-wrap items-end gap-3"><Pick label="Year it started" name="year" empty="All years" defaultValue={year} options={[1, 0, -1, -2, -3, -4].map((n) => [String(now + n), String(now + n)] as const)} /><Button type="submit" look="quiet">Show</Button></form></Card>
      {rows.length ? (
        <Table label="What bookings made" head={["Booking", "Invoiced", "Models’ share", "Expenses", "Left for you"]}>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="min-w-44 wrap-anywhere"><Link href={`${base}/${row.id}`} className="font-semibold underline underline-offset-4">{row.title}</Link><span className="block text-soft">{[row.client, row.starts_on && shortDay(row.starts_on)].filter(Boolean).join(", ")}</span></td>
              {[row.invoiced, row.shares, row.spent].map((amount, n) => <td key={n} className="tabular-nums">{money(amount)}</td>)}
              <td className={`font-semibold tabular-nums ${leftFrom(row) < 0 ? "text-error" : ""}`}>{money(leftFrom(row))}{row.other > 0 && <span className="block text-sm font-normal text-soft">not all counted</span>}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty><p>{year ? "Nothing for that year." : "Nothing yet. A booking shows here once it has an issued invoice or an expense."}</p></Empty>}
      <Pages page={page} more={more} to={toPage(base, { year })} />
    </>
  );
}
