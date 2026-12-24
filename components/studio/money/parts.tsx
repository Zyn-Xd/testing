import type { ComponentProps, ReactNode } from "react";
import { numberText, type Status, statusOf } from "@/lib/platform/money/sums";
import type { DocumentRow } from "@/lib/platform/money/types";
import { Badge } from "../ui";

const tones: Record<Status, ComponentProps<typeof Badge>["tone"]> = { draft: "plain", sent: "plain", "part paid": "warn", paid: "good", overdue: "bad", credited: "plain", void: "plain", accepted: "good", declined: "bad", expired: "warn" };
/** "sent" means it was issued. This site doesn't send anything itself, so it reads "issued" here. */
export function StatusBadge({ doc, today }: { doc: DocumentRow; today: string }) {
  const status = statusOf(doc, today);
  return <Badge tone={tones[status]}>{status === "sent" ? "issued" : status}</Badge>;
}
export const titleOf = (doc: Pick<DocumentRow, "kind" | "number" | "bill_name">) => (doc.number === null ? `Draft ${doc.kind}${doc.bill_name && ` for ${doc.bill_name}`}` : numberText(doc.kind, doc.number));

export const Figures = ({ items }: { items: { name: string; value: ReactNode }[] }) => (
  <dl className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
    {items.map(({ name, value }) => <div key={name} className="flex flex-col-reverse justify-end gap-2 rounded-[28px] bg-card p-6"><dt className="text-soft">{name}</dt><dd className="font-display text-[40px] leading-none font-extrabold">{value}</dd></div>)}
  </dl>
);

export const pageFrom = (value: string | undefined) => Math.min(Math.max(Number.parseInt(value ?? "1", 10) || 1, 1), 100_000);

export const linkStyle = "inline-flex min-h-11 items-center font-semibold underline underline-offset-4";
