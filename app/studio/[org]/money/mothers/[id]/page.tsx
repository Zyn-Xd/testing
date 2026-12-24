import { EndMotherModel, MotherForm, MotherModelForm, PayMother, RemoveFrom } from "@/components/studio/money/mother-forms";
import { Figures } from "@/components/studio/money/parts";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { Card, Empty, PageHead, Table, TextLink } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { listCore } from "@/lib/platform/core";
import { moneyText } from "@/lib/platform/money";
import { getMother, ROWS } from "@/lib/platform/money/mothers";
import { getSettings, sellerFrom, todayFor } from "@/lib/platform/money/settings";
import { numberText } from "@/lib/platform/money/sums";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Mother agency" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const member = await pageMember(handle, "money");
  const { org } = member;
  const [{ agency, models, earnings, payouts }, everyone, settings] = await Promise.all([orMissing(getMother(member, id)), listCore("models", org.id), getSettings(org.id)]);
  const today = todayFor(org);
  const money = (amount: number) => moneyText(amount, org.currency);
  const owed = agency.due - agency.paid;
  const base = `/studio/${org.handle}/money`;
  const api = `${org.handle}/money/mothers/${agency.id}`;
  const shareText = (rate: number, of: "fee" | "commission") => `${rate / 100}% of ${of === "fee" ? "the fee" : "the commission"}`;
  return (
    <>
      <PageHead title={agency.name}><PrintButton quiet small /></PageHead>
      <PrintStyle />
      <div className="mb-5 grid gap-5 print:hidden">
        <Card title="Models">
          {models.length > 0 && <ul className="mb-5">{models.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-x-3 border-t border-line py-3 first:border-0"><span className="mr-auto"><b className="font-semibold">{m.name}</b><span className="block text-soft">{shareText(m.rate, m.share_of)}, from {shortDay(m.from_on)}{m.until && ` to ${shortDay(m.until)}`}</span></span>{!m.until && <EndMotherModel handle={org.handle} id={agency.id} link={m.id} name={m.name} today={m.from_on > today ? m.from_on : today} />}</li>)}</ul>}
          <MotherModelForm handle={org.handle} id={agency.id} models={everyone.filter((m) => m.status !== "archived").map((m) => ({ value: m.id, name: m.name }))} today={today} />
          <p className="mt-4 text-soft">It counts on invoices issued from that day. It comes out of your side, so the model’s own share stays the same.</p>
        </Card>
        {owed > 0 && <Card title="Record a payment to them"><PayMother handle={org.handle} id={agency.id} owed={owed} today={today} /><p className="mt-4 text-soft">This only keeps a record. No money is moved from here.</p></Card>}
        <Card title="Details"><MotherForm handle={org.handle} agency={agency} />{!agency.due && !agency.paid && <div className="mt-3"><RemoveFrom path={api} about={agency.name} ask={`Delete ${agency.name}? You can’t get it back.`} after={`${base}/mothers`}>Delete this agency</RemoveFrom></div>}</Card>
      </div>
      <article id="paper" className="grid gap-5">
        <p className="font-semibold">Statement for {agency.name} from {sellerFrom(org, settings).name}, {shortDay(today)}</p>
        <Figures items={[{ name: "Their share so far", value: money(agency.due) }, { name: "Paid", value: money(agency.paid) }, { name: owed < 0 ? "Paid too much" : "Still owed", value: money(Math.abs(owed)) }]} />
        {earnings.length ? (
          <Table label="Work" head={["Invoice", "Date", "Model", "Work", "Fee", "Share", "Due to them"]}>
            {earnings.map((e) => <tr key={e.id}><td><TextLink href={`${base}/documents/${e.document_id}`}>{numberText("invoice", e.number)}</TextLink></td><td className="whitespace-nowrap">{shortDay(e.issued_on)}</td><td>{e.model}</td><td className="break-words">{e.description}</td><td className="tabular-nums">{money(e.net)}</td><td>{shareText(e.rate, e.share_of)}</td><td className="tabular-nums">{money(e.due)}</td></tr>)}
          </Table>
        ) : <Empty><p>No issued invoices for their models yet.</p></Empty>}
        {payouts.length > 0 && <Table label="Paid to them" head={["Date", "Amount", "Note", ""]}>{payouts.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{shortDay(p.paid_on)}</td><td className="tabular-nums">{money(p.amount)}</td><td className="break-words">{p.note}</td><td><RemoveFrom path={`${api}/payouts/${p.id}`} about={money(p.amount)} ask={`Delete the payment of ${money(p.amount)}? Only do this if it was entered by mistake.`}>Delete</RemoveFrom></td></tr>)}</Table>}
        {(earnings.length >= ROWS || payouts.length >= ROWS) && <p>The lists show the latest {ROWS} rows. The totals count everything.</p>}
      </article>
    </>
  );
}
