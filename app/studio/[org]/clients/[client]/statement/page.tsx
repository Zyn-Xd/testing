import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { Button, ButtonLink, Card, Empty, Input, PageHead, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { billingOf, findClient } from "@/lib/platform/clients/queries";
import { moneyText } from "@/lib/platform/money";
import { clientStatements, lineName, statementDays } from "@/lib/platform/money/client-statement";
import { getSettings, sellerFrom, todayFor } from "@/lib/platform/money/settings";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Client statement" };
type Props = { params: Promise<{ org: string; client: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org: handle, client: id } = await params;
  const { org } = await pageMember(handle, "money");
  const base = `/studio/${org.handle}/clients`;
  const client = await findClient(org.id, id);
  if (!client) notFound();
  if (client.into_id) redirect(`${base}/${client.into_id}/statement`);
  const today = todayFor(org);
  const query = await searchParams;
  const { from, to } = statementDays(query.from, query.to, today);
  const [statements, billing, settings] = await Promise.all([clientStatements(org.id, id, from, to), billingOf(org.id, id), getSettings(org.id)]);
  const seller = sellerFrom(org, settings);
  return (
    <>
      <PageHead title="Statement" note={client.name}>
        <ButtonLink look="quiet" href={`${base}/${id}`}>Back to the client</ButtonLink>
        <ButtonLink look="quiet" href={`/api/studio/${org.handle}/clients/${id}/statement?from=${from}&to=${to}`} download>Spreadsheet</ButtonLink>
        <PrintButton quiet small />
      </PageHead>
      <PrintStyle />
      <Card title="Dates" className="mb-5">
        <form className="flex flex-wrap items-end gap-3">
          <Input label="From" name="from" type="date" max={today} required defaultValue={from} />
          <Input label="To" name="to" type="date" max={today} required defaultValue={to} />
          <Button type="submit">Show</Button>
        </form>
      </Card>
      <article id="paper" className="grid gap-5 rounded-[10px] border border-line bg-field p-5 sm:p-8">
        <div className="flex flex-wrap justify-between gap-6">
          <div><p className="font-semibold break-words">{seller.name}</p><p className="break-words whitespace-pre-line">{seller.address}</p></div>
          <div><p className="text-soft">For</p><p className="font-semibold break-words">{client.name}</p><p className="break-words whitespace-pre-line">{billing?.address}</p></div>
        </div>
        <h2 className="text-2xl">Statement, {shortDay(from)} to {shortDay(to)}</h2>
        {statements.map((s) => {
          const money = (amount: number) => moneyText(amount, s.currency);
          return (
            <section key={s.currency} className="grid gap-3">
              <Table label={`Statement in ${s.currency}`} head={["Date", "What", "Amount", "Balance"]}>
                <tr><td className="whitespace-nowrap">{shortDay(from)}</td><td>Balance before</td><td /><td className="tabular-nums">{money(s.before)}</td></tr>
                {s.lines.map((line, i) => <tr key={i}><td className="whitespace-nowrap">{shortDay(line.day)}</td><td><Link href={`/studio/${org.handle}/money/documents/${line.document_id}`} className="font-semibold underline underline-offset-4">{lineName(line)}</Link></td><td className="tabular-nums">{money(line.amount)}</td><td className="tabular-nums">{money(line.balance)}</td></tr>)}
              </Table>
              <p data-keep="" className="text-xl font-semibold">{s.after < 0 ? `We owe you ${money(-s.after)}` : s.after ? `Still to pay: ${money(s.after)}` : "Nothing to pay"}</p>
            </section>
          );
        })}
        {!statements.length && <Empty><p>Nothing invoiced or paid up to {shortDay(to)}.</p></Empty>}
        {statements.some((s) => s.after > 0) && seller.payment_details && <div data-keep=""><h3 className="mb-1.5 text-xl">How to pay</h3><p className="break-words whitespace-pre-line">{seller.payment_details}</p></div>}
      </article>
    </>
  );
}
