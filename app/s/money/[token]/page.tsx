import type { Metadata } from "next";
import { Paper } from "@/components/studio/money/paper";
import { PrintButton } from "@/components/studio/print-button";
import { QuoteAnswer } from "@/components/studio/money/quote-answer";
import { Card } from "@/components/studio/ui";
import { openLink } from "@/lib/platform/money/links";
import { statusOf } from "@/lib/platform/money/sums";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Private document", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const opened = await openLink(token);
  if (!opened) return <main className="mx-auto max-w-[640px] px-5 py-20"><h1 className="mb-4 text-5xl">This link doesn’t work</h1><p>It may have ended or been cancelled. Ask whoever sent it for a new one.</p></main>;
  const { doc, lines, today } = opened;
  const status = statusOf(doc, today);
  return (
    <main className="mx-auto grid max-w-[900px] gap-5 px-[max(4vw,18px)] py-9">
      <div><PrintButton quiet small /></div>
      <Paper doc={doc} lines={lines} />
      {doc.kind === "quote" && doc.state !== "void" && (
        <Card title="Your answer">
          {status === "sent" ? <QuoteAnswer token={token} /> : status === "expired" ? <p>This quote has expired. Ask for a new one.</p> : <p role="status">This quote was {status} by {doc.answered_by.replace(/ \(recorded by .*\)$/, "")}.</p>}
        </Card>
      )}
    </main>
  );
}
