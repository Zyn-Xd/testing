import { linkStyle } from "@/components/studio/money/parts";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { Button, ButtonLink, Card, Empty, Input, PageHead, Table } from "@/components/studio/ui";
import { moneyText } from "@/lib/platform/money";
import { yearOf } from "@/lib/platform/money/periods";
import { getSettings, sellerFrom, todayFor } from "@/lib/platform/money/settings";
import { hundredths } from "@/lib/platform/money/sums";
import { leftOf, periodText, type TaxRow, taxPeriod, taxSummary } from "@/lib/platform/money/tax";
import { pageMember } from "@/lib/platform/session";
import Link from "next/link";

export const metadata = { title: "Tax summary" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const query = await searchParams;
  const period = taxPeriod(org, query.from, query.to);
  const [list, settings] = await Promise.all([taxSummary(org.id, period), getSettings(org.id)]);
  const seller = sellerFrom(org, settings);
  const base = `/studio/${org.handle}/money/tax`;
  const year = Number(todayFor(org).slice(0, 4));
  const address = ({ from, to }: { from: string; to: string }) => `${base}?${new URLSearchParams({ from, to })}`;
  return (
    <>
      <PageHead title="Tax summary" note="Tax on what you invoiced, for you to check with your accountant.">
        <PrintButton quiet small />
        <ButtonLink href={`/api${base}?${new URLSearchParams(period)}`} download look="quiet" small>Spreadsheet</ButtonLink>
      </PageHead>
      <PrintStyle />
      <Card title="Dates" className="mb-5">
        <form className="flex flex-wrap items-end gap-3">
          <Input label="From" name="from" type="date" required defaultValue={period.from} />
          <Input label="To" name="to" type="date" required defaultValue={period.to} />
          <Button type="submit">Show</Button>
        </form>
        <p className="mt-2 flex flex-wrap gap-x-5">
          {[year, year - 1].map((n) => <Link key={n} href={address(yearOf("calendar", n))} className={linkStyle}>{n}</Link>)}
          {[year, year - 1].map((n) => <Link key={n} href={address(yearOf("april", n))} className={linkStyle}>{`From 6 April ${n}`}</Link>)}
        </p>
        <p className="text-soft">Up to two years. Quarters are three months each, counted from the first day you choose.</p>
      </Card>
      <article id="paper" className="grid gap-5">
        <div><p className="font-semibold">{`${seller.name}, ${periodText(period)}`}</p>{seller.tax_number && <p>{`Tax number: ${seller.tax_number}`}</p>}</div>
        {list.map((one) => (
          <section key={one.currency} className="grid gap-5">
            {list.length > 1 && <h2 className="text-3xl">{one.currency}</h2>}
            <Rates title="The whole period" rows={one.whole} currency={one.currency} />
            {one.quarters.map((part) => <Rates key={part.from} title={periodText(part)} rows={part.rows} currency={one.currency} />)}
          </section>
        ))}
        {!list.length && <Empty><p>No invoices or credit notes were issued in these dates.</p></Empty>}
        <div className="grid gap-1 text-soft">
          <p>Each paper counts on the day it was issued, whether or not it’s been paid. Voided ones aren’t counted.</p>
          <p>Tax you paid on expenses isn’t here: expenses are kept as one amount, without the tax in them. Take that from your receipts.</p>
          <p>This is a summary, not a tax return. Check it with an accountant before you use it for one.</p>
        </div>
      </article>
    </>
  );
}

function Rates({ title, rows, currency }: { title: string; rows: TaxRow[]; currency: string }) {
  const money = (amount: number) => moneyText(amount, currency);
  const sum = leftOf(rows);
  return (
    <section data-keep="">
      <h3 className="mb-2 text-xl">{title}</h3>
      {rows.length ? (
        <Table label={title} head={["Rate", "Invoiced before tax", "Tax on it", "Credited before tax", "Tax on that", "Left before tax", "Tax left"]}>
          {rows.map((row) => <tr key={row.rate}><td className="whitespace-nowrap">{row.rate ? `${hundredths(row.rate)}%` : "No tax"}</td>{[row.net, row.tax, row.credited_net, row.credited_tax, row.net - row.credited_net, row.tax - row.credited_tax].map((amount, n) => <td key={n} className="tabular-nums">{money(amount)}</td>)}</tr>)}
          <tr className="font-semibold"><td colSpan={5}>Altogether</td><td className="tabular-nums">{money(sum.net)}</td><td className="tabular-nums">{money(sum.tax)}</td></tr>
        </Table>
      ) : <p className="text-soft">Nothing issued.</p>}
    </section>
  );
}
