import Link from "next/link";
import { notFound } from "next/navigation";
import { Figures } from "@/components/studio/money/parts";
import { ChargeForm, DeleteCharge } from "@/components/studio/money/charge-form";
import { BankCard } from "@/components/studio/money/bank-card";
import { DeletePayout, PayoutForm } from "@/components/studio/money/payout-form";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, Card, Empty, PageHead, Table } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { chargeNames } from "@/lib/platform/money/charge-kinds";
import { maskedBank } from "@/lib/platform/money/bank";
import { getStatement, readyToPay, STATEMENT_ROWS, stillOwed } from "@/lib/platform/money/payouts";
import { getSettings, sellerFrom, todayFor } from "@/lib/platform/money/settings";
import { hundredths, numberText } from "@/lib/platform/money/sums";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

export const metadata = { title: "Model statement" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "money");
  const { model, sums, earnings, payouts, charges } = await getStatement(org.id, id).catch((error) => (error instanceof Refuse ? notFound() : Promise.reject(error)));
  const today = todayFor(org);
  const money = (amount: number) => moneyText(amount, org.currency);
  const owed = stillOwed(sums);
  const ready = readyToPay(sums);
  const seller = sellerFrom(org, await getSettings(org.id));
  return (
    <>
      <PageHead title={model.name}><ButtonLink href={`/studio/${org.handle}/money/models/${model.id}/year`} look="quiet" small>Year statement</ButtonLink><PrintButton quiet small /></PageHead>
      <PrintStyle />
      {owed > 0 && <Card title="Record a payment to them" className="mb-5"><PayoutForm handle={org.handle} modelId={model.id} suggested={ready || owed} today={today} /><p className="mt-4 text-soft">This only keeps a record. No money is moved from here.</p></Card>}
      <BankCard name={model.name} bank={await maskedBank(org.id, model.id)} path={`${org.handle}/money/bank/${model.id}`} now={Date.now()} />
      <Card title="Advances and costs" className="mb-5"><p className="mb-4 max-w-[68ch] text-soft">Money you gave them early, or paid for them and agreed to take back. Only take off what your agreement with them allows. Adding it here doesn’t add it to your own expenses.</p><ChargeForm handle={org.handle} modelId={model.id} today={today} /></Card>
      <article id="paper" className="grid gap-5">
        <p className="font-semibold">Statement for {model.name} from {seller.name}, {dayName(today)}</p>
        <Figures items={[{ name: "Earned after commission", value: money(sums.earned) }, { name: "Paid out", value: money(sums.paid_out) }, ...(sums.charged ? [{ name: "Advances and costs", value: money(sums.charged) }] : []), { name: owed < 0 ? "They’ve had too much" : "Still owed", value: money(Math.abs(owed)) }, { name: "Of that, the client has paid", value: money(ready) }]} />
        <h2 className="mt-3 text-3xl">Work</h2>
        {earnings.length ? (
          <Table label="Work" head={["Invoice", "Date", "Work", "Fee", "Commission", "Their share", "Client has paid"]}>
            {earnings.map((e) => <tr key={e.id}><td><Link href={`/studio/${org.handle}/money/documents/${e.document_id}`} className="font-semibold whitespace-nowrap underline underline-offset-4">{numberText("invoice", e.number)}</Link></td><td className="whitespace-nowrap">{dayName(e.issued_on, "en", "short")}</td><td>{e.description}<span className="block text-soft">{e.bill_name}</span></td><td className="tabular-nums">{money(e.net)}</td><td className="whitespace-nowrap tabular-nums">{money(e.fee)} ({hundredths(e.commission)}%)</td><td className="font-semibold tabular-nums">{money(e.share)}</td><td>{e.settled ? "Yes" : "Not yet"}</td></tr>)}
          </Table>
        ) : <Empty><p>No issued invoices have a line for {model.name} yet.</p></Empty>}
        <h2 className="mt-3 text-3xl">Paid out</h2>
        {payouts.length ? (
          <Table label="Paid out" head={["Date", "Amount", "Note", ""]}>
            {payouts.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{dayName(p.paid_on, "en", "short")}</td><td className="tabular-nums">{money(p.amount)}</td><td className="break-words">{p.note}</td><td><DeletePayout handle={org.handle} id={p.id} about={money(p.amount)} /></td></tr>)}
          </Table>
        ) : <Empty><p>Nothing paid out yet.</p></Empty>}
        {charges.length > 0 && (
          <>
            <h2 className="mt-3 text-3xl">Advances and costs</h2>
            <Table label="Advances and costs" head={["Date", "Kind", "For", "Amount", ""]}>
              {charges.map((c) => <tr key={c.id}><td className="whitespace-nowrap">{dayName(c.charged_on, "en", "short")}</td><td>{chargeNames[c.kind]}</td><td className="break-words">{c.what}</td><td className="tabular-nums">{money(c.amount)}</td><td><DeleteCharge handle={org.handle} id={c.id} about={`${c.what}, ${money(c.amount)}`} /></td></tr>)}
            </Table>
          </>
        )}
        {(earnings.length >= STATEMENT_ROWS || charges.length >= STATEMENT_ROWS || payouts.length >= STATEMENT_ROWS) && <p>The lists show the latest {STATEMENT_ROWS} rows. The totals count everything.</p>}
        <p className="text-soft">Fees are before tax. Credited amounts are already taken off.</p>
      </article>
    </>
  );
}
