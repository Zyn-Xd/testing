import Link from "next/link";
import { notFound } from "next/navigation";
import { Figures, linkStyle } from "@/components/studio/money/parts";
import { ButtonLink, Card, Empty, PageHead, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { jobProfit, leftFrom } from "@/lib/platform/money/profit";
import { numberText } from "@/lib/platform/money/sums";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

export const metadata = { title: "What a booking made" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "money");
  const { sums, invoices, people, expenses } = await jobProfit(org, id).catch((error) => (error instanceof Refuse ? notFound() : Promise.reject(error)));
  const money = (amount: number) => moneyText(amount, org.currency);
  const base = `/studio/${org.handle}`;
  const left = leftFrom(sums);
  return (
    <>
      <PageHead title="What it made" note={[sums.title, sums.client, sums.starts_on && shortDay(sums.starts_on)].filter(Boolean).join(", ")}><ButtonLink href={`${base}/bookings/${sums.id}`} look="quiet">Back to the booking</ButtonLink></PageHead>
      <div className="grid gap-5">
        <Figures items={[{ name: "Invoiced, less credits", value: money(sums.invoiced) }, { name: "Models’ share", value: money(sums.shares) }, ...(sums.mothers ? [{ name: "Mother agencies", value: money(sums.mothers) }] : []), { name: "Expenses", value: money(sums.spent) }, { name: left < 0 ? "Lost on it" : "Left for you", value: money(Math.abs(left)) }]} />
        {sums.fees > 0 && <p>{`Your commission is ${money(sums.fees)} of that. The rest is what you charged for yourselves, and costs you passed on.`}</p>}
        {sums.drafts > 0 && <p className="font-semibold">{sums.drafts === 1 ? "There’s a draft invoice that isn’t counted yet." : `There are ${sums.drafts} draft invoices that aren’t counted yet.`}</p>}
        {sums.other > 0 && <p className="font-semibold">{`Invoices in another currency than ${org.currency} aren’t counted: ${sums.other}.`}</p>}
        <Card title="Invoices">
          {invoices.length ? <ul>{invoices.map((doc) => <li key={doc.id}><Link href={`${base}/money/documents/${doc.id}`} className={linkStyle}>{`${numberText("invoice", doc.number)}, ${moneyText(doc.net, doc.currency)}`}</Link></li>)}</ul> : <p className="text-soft">None yet.</p>}
        </Card>
        <section><h2 className="mb-4 text-3xl">Models</h2>
          {people.length ? <Table label="Models" head={["Model", "Fee", "Your commission", "Their share"]}>{people.map((one) => <tr key={one.id}><td className="min-w-36 wrap-anywhere"><Link href={`${base}/money/models/${one.id}`} className="font-semibold underline underline-offset-4">{one.name}</Link></td>{[one.net, one.fee, one.share].map((amount, n) => <td key={n} className="tabular-nums">{money(amount)}</td>)}</tr>)}</Table> : <Empty><p>No issued invoice has a line for a model yet.</p></Empty>}
        </section>
        <section><h2 className="mb-4 text-3xl">Expenses</h2>
          {expenses.length ? <Table label="Expenses" head={["Date", "For", "Amount", "Charge to client"]}>{expenses.map((one) => <tr key={one.id}><td className="whitespace-nowrap">{shortDay(one.spent_on)}</td><td className="min-w-40 wrap-anywhere">{one.description}<span className="block text-soft">{one.category}</span></td><td className="tabular-nums">{money(one.amount)}</td><td>{one.rebill ? "Yes" : "No"}</td></tr>)}</Table> : <Empty><p>None noted for this booking. Choose the booking when you add one under Expenses.</p></Empty>}
        </section>
        <p className="text-soft">Invoices are before tax. Expenses are what you paid, with any tax in them. Your own time and office costs aren’t here.</p>
      </div>
    </>
  );
}
