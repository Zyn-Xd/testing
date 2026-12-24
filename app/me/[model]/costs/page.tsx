import type { Metadata } from "next";
import { SendCost } from "@/components/me/send-cost";
import { Press } from "@/components/studio/save-form";
import { Badge, Card, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { ownCosts } from "@/lib/platform/me/costs";
import { pageModel } from "@/lib/platform/me/visit";
import { moneyText } from "@/lib/platform/money";
import { claimTones, ownClaimNames } from "@/lib/platform/money/claim-states";

export const metadata: Metadata = { title: "Costs" };

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const { costs, jobs } = await ownCosts(visit);
  const { org, currency, today } = visit;
  const base = `me/${visit.model_id}`;
  const owed = costs.filter(({ state }) => state === "agreed").reduce((sum, { amount }) => sum + amount, 0);
  return (
    <>
      <PageHead title="Costs" note={`Things you paid for, that ${org} may pay you back for`} />
      <div className="grid gap-5">
        <Card title="Ask for a cost back">
          <p className="mb-4 text-soft">Add a receipt if you have one. Only people at {org} who deal with money can open it.</p>
          <SendCost path={`${base}/costs`} jobs={jobs} today={today} currency={currency} />
        </Card>
        <Card title="What you’ve asked for">
          {owed > 0 && <p className="mb-4">{`${org} has agreed to pay you back ${moneyText(owed, currency)}.`}</p>}
          {costs.length ? (
            <ul>
              {costs.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0">
                  <span className="min-w-0 flex-1 basis-[220px]">
                    <b className="wrap-anywhere">{c.what}</b>
                    <span className="block text-sm wrap-anywhere text-soft">{[shortDay(c.spent_on), c.job, c.paid_on && `paid back ${shortDay(c.paid_on)}`].filter(Boolean).join(", ")}</span>
                    {c.reply && <span className="block wrap-anywhere">{`They said: ${c.reply}`}</span>}
                  </span>
                  <b className="tabular-nums">{moneyText(c.amount, currency)}</b>
                  <Badge tone={claimTones[c.state]}>{ownClaimNames[c.state]}</Badge>
                  {c.file_id && <a href={`/api/studio/${base}/files/${c.file_id}`} download aria-label={`Receipt for ${c.what}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Receipt</a>}
                  {c.state === "waiting" && <Press path={`${base}/costs/${c.id}`} ask={`Take back “${c.what}”?`} about={c.what}>Take back</Press>}
                </li>
              ))}
            </ul>
          ) : <p className="text-soft">Nothing yet.</p>}
        </Card>
      </div>
    </>
  );
}
