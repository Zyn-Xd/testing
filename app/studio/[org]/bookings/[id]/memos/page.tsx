import { MemoForm, WithdrawMemo } from "@/components/studio/bookings/memo-form";
import { MemoView } from "@/components/studio/bookings/memo-view";
import { Badge, ButtonLink, Card, Empty, PageHead } from "@/components/studio/ui";
import { memoChanges, type MemoState, memoStates, type SentMemo } from "@/lib/platform/bookings/memo";
import { bookingMemos } from "@/lib/platform/bookings/memos";
import { orMissing } from "@/lib/platform/bookings/missing";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Deal memos" };
const tones: Record<MemoState, "plain" | "good" | "warn" | "bad"> = { waiting: "warn", yes: "good", no: "bad", withdrawn: "plain" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "money");
  const { job, commission, people } = await orMissing(bookingMemos(org.id, id));
  const path = `${org.handle}/bookings/${job.id}`;
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: org.timezone, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const sentBy = (memo: SentMemo) => `Written by ${memo.sent_by}, ${when.format(memo.sent_at)}${memo.answered_at ? `. Answered ${when.format(memo.answered_at)}` : ""}`;
  const over = job.status === "cancelled" || job.status === "done";
  return (
    <>
      <PageHead title="Deal memos" note={job.title}><ButtonLink look="quiet" href={`/studio/${path}`}>Back to the booking</ButtonLink></PageHead>
      <p className="mb-6 max-w-[68ch] text-soft">A memo tells a model what the job is, what they’ll be paid and when, before they agree. They read it on their own private page and say yes or no there. Nothing is sent, so make them a link from their page under Models if they don’t have one. It’s a record, not legal advice.</p>
      {!job.starts_on && !over && <p className="mb-5 font-semibold">Add dates to the booking before writing one.</p>}
      {people.length ? (
        <div className="grid gap-5">
          {people.map(({ now, memos }) => {
            const [latest, ...before] = memos;
            const changed = latest && latest.state !== "withdrawn" && latest.state !== "no" ? memoChanges(latest.memo, { ...now, starts_on: now.starts_on ?? "" }) : [];
            const start = latest?.memo ?? { work: "", hours: "", expenses: "", pay_days: 30, other: "", commission };
            return (
              <Card key={now.model_id} title={now.name}>
                {latest ? (
                  <div className="grid gap-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Badge tone={tones[latest.state]}>{memoStates[latest.state]}</Badge><span className="text-sm text-soft">{sentBy(latest)}</span>{latest.state === "waiting" && <WithdrawMemo path={path} id={latest.id} name={now.name} />}</div>
                    {latest.note && <p className="wrap-anywhere">“{latest.note}”</p>}
                    {changed.length > 0 && <p className="rounded-[10px] border border-error p-3 font-semibold text-error">The booking has changed since: {changed.join(", ")}. Write a new memo so they can agree to that.</p>}
                    <MemoView memo={latest.memo} />
                  </div>
                ) : <p className="mb-4 text-soft">Nothing written yet.</p>}
                {!over && job.starts_on && <div className="mt-5"><MemoForm key={memos.length} path={path} model={{ id: now.model_id, name: now.name }} start={start} again={memos.length > 0} open={false} /></div>}
                {before.length > 0 && <details className="mt-5 border-t border-line pt-3"><summary className="inline-flex min-h-11 items-center font-semibold">Earlier ones ({before.length})</summary><ul className="mt-2 grid gap-6">{before.map((memo) => <li key={memo.id}><p className="mb-2 flex flex-wrap items-center gap-x-3"><Badge tone={tones[memo.state]}>{memoStates[memo.state]}</Badge><span className="text-sm text-soft">{sentBy(memo)}</span></p><MemoView memo={memo.memo} /></li>)}</ul></details>}
              </Card>
            );
          })}
        </div>
      ) : <Empty><p>Nobody is on this booking yet. Add models to it first.</p></Empty>}
    </>
  );
}
