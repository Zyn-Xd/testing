import type { SharedDocument } from "@/lib/platform/money/links";
import { statusOf } from "@/lib/platform/money/sums";
import { Card } from "../ui";
import { QuoteAnswer } from "./quote-answer";

/** Under a quote: the buttons to answer it, or what came of it. Nothing under anything else. */
export function AnswerCard({ doc, today, path, name }: { doc: SharedDocument; today: string; path: string; name?: string }) {
  if (doc.kind !== "quote" || doc.state === "void") return null;
  const status = statusOf(doc, today);
  return (
    <Card title="Your answer">
      {status === "sent" ? <QuoteAnswer path={path} name={name} /> : status === "expired" ? <p>This quote has expired. Ask for a new one.</p> : <p role="status">This quote was {status} by {doc.answered_by.replace(/ \(recorded by .*\)$/, "")}.</p>}
    </Card>
  );
}
