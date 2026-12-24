import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Paper } from "@/components/studio/money/paper";
import { PrintButton } from "@/components/studio/print-button";
import { AnswerCard } from "@/components/studio/money/answer-card";
import { openLink } from "@/lib/platform/money/links";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Private document", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const opened = await openLink(token);
  if (!opened) notFound();
  const { doc, lines, today } = opened;
  return (
    <main className="mx-auto grid max-w-[900px] gap-5 px-[max(4vw,18px)] py-9">
      <div><PrintButton quiet small /></div>
      <Paper doc={doc} lines={lines} />
      <AnswerCard doc={doc} today={today} path={`s/money/${token}`} />
    </main>
  );
}
