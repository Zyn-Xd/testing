import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnswerCard } from "@/components/studio/money/answer-card";
import { Paper } from "@/components/studio/money/paper";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink } from "@/components/studio/ui";
import { openClientPaper } from "@/lib/platform/client-area/papers";
import { pageClientMoney } from "@/lib/platform/client-area/visit";

export const metadata: Metadata = { title: "Quote or invoice" };

export default async function Page({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client, id } = await params;
  const visit = await pageClientMoney(client);
  const paper = await openClientPaper(visit, id);
  if (!paper) notFound();
  return (
    <div className="grid gap-5">
      <div data-no-print className="flex flex-wrap gap-2.5"><ButtonLink href={`/client/${client}/papers`} look="quiet">All papers</ButtonLink><PrintButton quiet /></div>
      <Paper doc={paper.doc} lines={paper.lines} />
      <AnswerCard doc={paper.doc} today={visit.today} path={`studio/as/${client}/papers/${id}`} name={visit.user.name} />
    </div>
  );
}
