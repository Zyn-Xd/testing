import Link from "next/link";
import { notFound } from "next/navigation";
import { AnswerForm, CreditForm, Payments, ShareLinks, VoidForm } from "@/components/studio/money/document-actions";
import { EditorFor } from "@/components/studio/money/editor-for";
import { Paper } from "@/components/studio/money/paper";
import { linkStyle, StatusBadge, titleOf } from "@/components/studio/money/parts";
import { PrintButton } from "@/components/studio/print-button";
import { Reminder } from "@/components/studio/money/reminder";
import { CopyButton, RepeatCard } from "@/components/studio/money/repeat";
import { StartButton } from "@/components/studio/money/start-buttons";
import { Card, PageHead } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { daysBetween } from "@/lib/platform/bookings/days";
import { getCore } from "@/lib/platform/core";
import { getAround, getCredited, getDocument, getLines } from "@/lib/platform/money/documents";
import { reminder } from "@/lib/platform/money/reminder";
import { getRepeat } from "@/lib/platform/money/repeats";
import { getSettings, todayFor } from "@/lib/platform/money/settings";
import { numberText } from "@/lib/platform/money/sums";
import { kindNames } from "@/lib/platform/money/types";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

export const metadata = { title: "Quote or invoice" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org, user } = await pageMember(handle, "money");
  const doc = await getDocument(org.id, id).catch((error) => (error instanceof Refuse ? notFound() : Promise.reject(error)));
  const lines = await getLines(org.id, id);
  if (doc.state === "draft" && doc.kind !== "credit") return <><PageHead title={titleOf(doc)} /><EditorFor org={org} kind={doc.kind} doc={doc} lines={lines} /></>;

  const [{ payments, links, related }, credited, repeat] = await Promise.all([getAround(org.id, doc), getCredited(org.id, id), getRepeat(org.id, id)]);
  const today = todayFor(org);
  const isInvoice = doc.kind === "invoice";
  const live = doc.state === "issued" || doc.state === "accepted";
  const [paid, balance] = [doc.paid ?? 0, doc.balance ?? 0];
  const late = isInvoice && doc.state === "issued" && balance > 0 && doc.due_on !== null && doc.due_on < today;
  const [settings, client] = late ? await Promise.all([getSettings(org.id), doc.client_id ? getCore("clients", org.id, doc.client_id) : null]) : [null, null];
  const chase = late && reminder({ client: doc.bill_name, number: numberText("invoice", doc.number), owed: moneyText(balance, doc.currency), due: dayName(doc.due_on!), days: daysBetween(doc.due_on!, today), agency: settings?.business_name || org.name, me: user.name, payment: settings?.payment_details ?? "" });
  const original = related.find((r) => r.id === doc.credits_id);
  const invoiced = related.some((r) => r.kind === "invoice" && r.state !== "void");
  const creditable = lines.map((l) => {
    const c = credited.find((x) => x.line_id === l.id);
    return { id: l.id, description: l.description, tax_rate: l.tax_rate, line: { net: l.net, tax: l.tax }, before: { net: c?.net ?? 0, tax: c?.tax ?? 0 } };
  });
  return (
    <>
      <PageHead title={titleOf(doc)} note={doc.bill_name}>
        <StatusBadge doc={doc} today={today} />
        {doc.kind !== "credit" && <CopyButton handle={org.handle} id={doc.id} />}
        <PrintButton quiet small />
      </PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <Paper doc={doc} lines={lines} credits={original?.number} />
        <aside className="grid gap-5">
          {(doc.answered_by || doc.void_reason || related.length > 0) && (
            <Card title="About it">
              {doc.answered_by && <p>{doc.state === "declined" ? "Declined" : "Accepted"} by {doc.answered_by}</p>}
              {doc.void_reason && <p>Voided: {doc.void_reason}</p>}
              <ul>{related.map((r) => <li key={r.id}><Link href={`/studio/${org.handle}/money/documents/${r.id}`} className={linkStyle}>{r.number === null ? `Draft ${r.kind}` : `${kindNames[r.kind]} ${numberText(r.kind, r.number)}`}, {moneyText(r.total, doc.currency)}{r.state === "void" && ", void"}</Link></li>)}</ul>
            </Card>
          )}
          {doc.kind === "quote" && doc.state === "accepted" && !invoiced && <Card title="Next"><StartButton handle={org.handle} from="quote" id={doc.id} label="Make the invoice" about={numberText("quote", doc.number)} /></Card>}
          {doc.kind === "quote" && doc.state === "issued" && <Card title="Their answer"><AnswerForm handle={org.handle} id={doc.id} /></Card>}
          {isInvoice && doc.state !== "void" && <Payments handle={org.handle} id={doc.id} currency={doc.currency} balance={balance} paid={paid} payments={payments} today={today} open={doc.state === "issued"} />}
          {chase && <Reminder {...chase} email={client?.email ?? ""} />}
          {doc.kind !== "credit" && live && <ShareLinks handle={org.handle} id={doc.id} links={links} />}
          {isInvoice && doc.state === "issued" && <RepeatCard handle={org.handle} id={doc.id} repeat={repeat} today={today} />}
          {isInvoice && doc.state === "issued" && creditable.some((l) => l.line.net > l.before.net) && <Card title="Credit it"><CreditForm handle={org.handle} id={doc.id} currency={doc.currency} lines={creditable} /></Card>}
          {doc.kind !== "credit" && live && paid === 0 && !(doc.credited ?? 0) && !(doc.kind === "quote" && invoiced) && <Card title="Void it"><VoidForm handle={org.handle} id={doc.id} word={doc.kind} /></Card>}
        </aside>
      </div>
    </>
  );
}
