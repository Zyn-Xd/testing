import type { Metadata } from "next";
import { Figures } from "@/components/studio/money/parts";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, Empty, PageHead, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { ownPay, payYears } from "@/lib/platform/me/pay";
import { pageModel } from "@/lib/platform/me/visit";
import { moneyText } from "@/lib/platform/money";
import { chargeNames } from "@/lib/platform/money/charge-kinds";
import { readyToPay, STATEMENT_ROWS, stillOwed } from "@/lib/platform/money/payouts";
import { hundredths } from "@/lib/platform/money/sums";

export const metadata: Metadata = { title: "Pay" };

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const [pay, years] = await Promise.all([ownPay(visit), payYears(visit)]);
  if (!pay) return <><PageHead title="Pay" /><Empty>{visit.org} doesn’t show pay here. Ask them for a statement.</Empty></>;
  const { sums, earnings, payouts, charges } = pay;
  const money = (amount: number) => moneyText(amount, visit.currency);
  const owed = stillOwed(sums);
  return (
    <>
      <PageHead title="Pay" note={`From ${visit.org}. If something looks wrong, ask them.`}>
        <ButtonLink href={`/me/${visit.model_id}/bank`} look="quiet" small>Bank details</ButtonLink>
        <ButtonLink href={`/me/${visit.model_id}/pay/year`} look="quiet" small>Year statement</ButtonLink>
        <PrintButton quiet small />
        <ButtonLink href={`/api/studio/me/${visit.model_id}/pay`} download look="quiet" small>Spreadsheet</ButtonLink>
      </PageHead>
      <PrintStyle />
      <article id="paper" className="grid gap-5">
        <p className="hidden font-semibold print:block">{visit.name}, statement from {visit.org}, {shortDay(visit.today)}</p>
        <Figures items={[{ name: "Earned after commission", value: money(sums.earned) }, { name: "Paid to you", value: money(sums.paid_out) }, ...(sums.charged ? [{ name: "Advances and costs", value: money(sums.charged) }] : []), { name: owed < 0 ? "To come off later pay" : "Still to come", value: money(Math.abs(owed)) }, { name: "Of that, clients have paid", value: money(readyToPay(sums)) }]} />
        <h2 className="mt-3 text-3xl">Work</h2>
        {earnings.length ? (
          <Table label="Work" head={["Date", "Work", "Fee", "Commission", "Yours", "Client has paid"]}>
            {earnings.map((e) => <tr key={e.id}><td className="whitespace-nowrap">{shortDay(e.issued_on)}</td><td className="min-w-[160px] wrap-anywhere">{e.description}<span className="block text-soft">{e.bill_name}</span></td><td className="tabular-nums">{money(e.net)}</td><td className="whitespace-nowrap tabular-nums">{money(e.fee)} ({hundredths(e.commission)}%)</td><td className="font-semibold tabular-nums">{money(e.share)}</td><td>{e.settled ? "Yes" : "Not yet"}</td></tr>)}
          </Table>
        ) : <Empty>Work shows here once {visit.org} has invoiced the client.</Empty>}
        {payouts.length > 0 && (
          <>
            <h2 className="mt-3 text-3xl">Paid to you</h2>
            <Table label="Paid to you" head={["Date", "Amount", "Note"]}>{payouts.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{shortDay(p.paid_on)}</td><td className="font-semibold tabular-nums">{money(p.amount)}</td><td className="wrap-anywhere">{p.note || "–"}</td></tr>)}</Table>
          </>
        )}
        {charges.length > 0 && (
          <>
            <h2 className="mt-3 text-3xl">Advances and costs</h2>
            <p className="text-soft">Money you had early, or that {visit.org} paid for you. It comes off what you’re owed.</p>
            <Table label="Advances and costs" head={["Date", "Kind", "For", "Amount"]}>{charges.map((c) => <tr key={c.id}><td className="whitespace-nowrap">{shortDay(c.charged_on)}</td><td>{chargeNames[c.kind]}</td><td className="wrap-anywhere">{c.what}</td><td className="font-semibold tabular-nums">{money(c.amount)}</td></tr>)}</Table>
          </>
        )}
        {years.length > 0 && (
          <>
            <h2 className="mt-3 text-3xl">By year</h2>
            <Table label="By year" head={["Year", "Earned", "Reached you"]}>{years.map((y) => <tr key={y.year}><td className="font-semibold">{y.year}</td><td className="tabular-nums">{money(y.earned)}</td><td className="tabular-nums">{money(y.received)}</td></tr>)}</Table>
          </>
        )}
        {Math.max(earnings.length, payouts.length, charges.length) >= STATEMENT_ROWS && <p>The lists show the latest {STATEMENT_ROWS} rows. The totals count everything.</p>}
        <p className="text-soft">Fees are before tax. Years run from January to December, and “reached you” counts advances. This isn’t a tax document.</p>
      </article>
    </>
  );
}
