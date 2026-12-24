import type { Metadata } from "next";
import Link from "next/link";
import { OwnContracts } from "@/components/studio/contracts/own-contracts";
import { Badge, ButtonLink, Card, Empty, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { clientContracts, clientPapers, type ClientPaper, toDealWith } from "@/lib/platform/client-area/papers";
import { pageClient } from "@/lib/platform/client-area/visit";
import { moneyText } from "@/lib/platform/money";
import { numberText, statusOf } from "@/lib/platform/money/sums";
import { kindNames } from "@/lib/platform/money/types";

export const metadata: Metadata = { title: "Papers" };

const words = { sent: "To pay", "part paid": "Part paid", paid: "Paid", overdue: "Overdue", credited: "Credited", accepted: "Accepted", declined: "Declined", expired: "Expired", draft: "", void: "" } as const;
function Standing({ paper, today }: { paper: ClientPaper; today: string }) {
  if (paper.kind === "credit") return null;
  const status = statusOf(paper, today);
  const good = status === "paid" || status === "accepted";
  return <Badge tone={status === "overdue" ? "bad" : good ? "good" : status === "sent" || status === "part paid" ? "warn" : "plain"}>{paper.kind === "quote" && status === "sent" ? "To answer" : words[status]}</Badge>;
}

export default async function Page({ params }: { params: Promise<{ client: string }> }) {
  const visit = await pageClient((await params).client);
  const { org, today, money } = visit;
  const base = `/client/${visit.client_id}/papers`;
  const [papers, contracts] = await Promise.all([money ? clientPapers(visit) : [], clientContracts(visit)]);
  const waiting = toDealWith(papers, today);
  const rest = papers.filter((one) => !waiting.includes(one));
  const list = (rows: ClientPaper[]) => (
    <ul>
      {rows.map((one) => (
        <li key={one.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0">
          <span className="min-w-0 flex-1 basis-[220px]">
            <Link href={`${base}/${one.id}`} className="font-semibold underline underline-offset-4">{`${kindNames[one.kind]} ${numberText(one.kind, one.number)}`}</Link>
            <span className="block text-sm text-soft">{`${shortDay(one.issued_on)}${one.due_on && waiting.includes(one) ? `, ${one.kind === "quote" ? "open until" : "pay by"} ${shortDay(one.due_on)}` : ""}`}</span>
          </span>
          <b className="tabular-nums">{moneyText(one.balance > 0 ? one.balance : one.total, one.currency)}</b>
          <Standing paper={one} today={today} />
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <PageHead title="Papers" note={money ? `Quotes, invoices and contracts from ${org}` : `Contracts from ${org}`}>
        {papers.length > 0 && <ButtonLink href={`${base}/statement`} look="quiet">Statement</ButtonLink>}
      </PageHead>
      <div className="grid gap-5">
        {waiting.length > 0 && <Card title="To answer or pay">{list(waiting)}</Card>}
        {contracts.length > 0 && <OwnContracts base={`${base}/contracts`} org={org} contracts={contracts} />}
        {rest.length > 0 && <Card title={waiting.length ? "Everything else" : "Quotes and invoices"}>{list(rest)}</Card>}
        {papers.length + contracts.length === 0 && <Empty>{money ? `Nothing here yet. Quotes and invoices from ${org}, and contracts you’re asked to sign, show here.` : `Nothing here yet. Contracts you’re asked to sign show here. If you should see invoices too, ask ${org} to turn that on.`}</Empty>}
      </div>
    </>
  );
}
