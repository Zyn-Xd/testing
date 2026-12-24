import Link from "next/link";
import { linkStyle, pageFrom } from "@/components/studio/money/parts";
import { Pages } from "@/components/studio/pages";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Card, Empty, Input, PageHead, Select, tab } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { claimNames, claimStates } from "@/lib/platform/money/claim-states";
import { type Claim, listClaims } from "@/lib/platform/money/claims";
import { todayFor } from "@/lib/platform/money/settings";
import { expenseCategories } from "@/lib/platform/money/types";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Models’ costs" };

const nothing = { waiting: "Nothing to answer. When a model with an account asks for a cost back, it shows here.", agreed: "Nothing to pay back.", refused: "None refused.", paid: "None paid back yet." };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ state?: string; page?: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const query = await searchParams;
  const state = claimStates.find((name) => name === query.state) ?? "waiting";
  const page = pageFrom(query.page);
  const { rows, more, sums } = await listClaims(org.id, state, page);
  const total = sums.find((sum) => sum.state === state)?.amount ?? 0;
  const base = `/studio/${org.handle}`;
  const today = todayFor(org);
  return (
    <>
      <PageHead title="Models’ costs" note="Things models paid for themselves, and ask you to pay back. They’re kept apart from what models earn." />
      <nav aria-label="Costs" className="mb-5 flex flex-wrap gap-1">
        {claimStates.map((name) => <Link key={name} href={`${base}/money/claims?state=${name}`} aria-current={name === state ? "page" : undefined} className={tab}>{`${claimNames[name]} (${sums.find((sum) => sum.state === name)?.count ?? 0})`}</Link>)}
      </nav>
      {total > 0 && <p className="mb-4">{`${moneyText(total, org.currency)} in all`}</p>}
      {rows.length ? (
        <ul className="grid gap-4">
          {rows.map((claim) => (
            <li key={claim.id}>
              <Card>
                <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
                  <h2 className="min-w-0 text-lg font-semibold wrap-anywhere">{claim.what}</h2>
                  <b className="text-lg tabular-nums">{moneyText(claim.amount, org.currency)}</b>
                </div>
                <p className="flex flex-wrap items-center gap-x-5">
                  <Link href={`${base}/models/${claim.model_id}`} className={linkStyle}>{claim.model}</Link>
                  <span className="text-soft">{`Paid ${shortDay(claim.spent_on)}`}</span>
                  {claim.job_id && <Link href={`${base}/bookings/${claim.job_id}`} className={linkStyle}>{claim.job}</Link>}
                  {claim.file_id ? <a href={`/api${base}/files/${claim.file_id}`} download aria-label={`Receipt for ${claim.what}`} className={linkStyle}>Receipt</a> : <span className="text-soft">No receipt</span>}
                  {claim.rebill === 1 && <span className="text-soft">{`Charged on to ${claim.client ?? "the client"}`}</span>}
                </p>
                {claim.reply && <p className="wrap-anywhere">{`You said: ${claim.reply}`}</p>}
                {claim.paid_on && <p>{`Paid back ${shortDay(claim.paid_on)}`}</p>}
                <Steps claim={claim} path={`${org.handle}/money/claims/${claim.id}`} today={today} />
              </Card>
            </li>
          ))}
        </ul>
      ) : <Empty><p>{nothing[state]}</p></Empty>}
      <Pages page={page} more={more} to={(n) => `${base}/money/claims?state=${state}&page=${n}`} />
    </>
  );
}

function Steps({ claim, path, today }: { claim: Claim; path: string; today: string }) {
  if (claim.state === "waiting") {
    return (
      <div className="mt-2 grid gap-x-8 sm:grid-cols-2">
        <Fold title="Agree to pay it back">
          <SaveForm path={path} method="PUT" button="Agree" className="grid gap-4">
            <input type="hidden" name="step" value="agree" />
            <Select label="Category, for your expenses" name="category" options={expenseCategories} />
            {claim.client && <label className="flex min-h-11 items-center gap-2.5 font-semibold"><input type="checkbox" name="rebill" className="size-5 accent-red" />{`Charge it on to ${claim.client}`}</label>}
          </SaveForm>
        </Fold>
        <Fold title="Refuse it">
          <SaveForm path={path} method="PUT" button="Refuse" className="grid gap-4">
            <input type="hidden" name="step" value="refuse" />
            <Input label="Why not? The model sees this." name="reply" required maxLength={300} />
          </SaveForm>
        </Fold>
      </div>
    );
  }
  const undo = { refused: "Look at it again? It goes back to the ones to answer.", agreed: "Undo your yes? The expense it made is deleted too.", paid: "Undo this? It goes back to the ones to answer, and the expense it made is deleted." }[claim.state];
  return (
    <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-2">
      {claim.state === "agreed" && (
        <SaveForm path={path} method="PUT" button="Mark as paid back" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="step" value="paid" />
          <Input label="Day it was paid" name="paid_on" type="date" required defaultValue={today} max={today} />
        </SaveForm>
      )}
      <Press path={path} method="PUT" body={{ step: "back" }} ask={undo} about={claim.what}>Undo</Press>
    </div>
  );
}
