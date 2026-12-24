"use client";

import { type FormEvent, useState } from "react";
import type { MemoWords } from "@/lib/platform/bookings/memo";
import { readMoney } from "@/lib/platform/money";
import { Area, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

type Props = { path: string; model: { id: string; name: string }; start: MemoWords; again: boolean; open: boolean };

/** Writes a memo for one model. The job, the dates, the place, the usage and the fee come from the booking. */
export function MemoForm({ path, model, start, again, open: startOpen }: Props) {
  const { send, busy, problem, setProblem } = useSend();
  const [open, setOpen] = useState(startOpen);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const commission = readMoney(form.commission || "0");
    if (commission === null || commission > 10_000) return setProblem("The commission should be a percentage, such as 20 or 12.5.");
    if (await send("POST", `${path}/memos`, { ...form, model: model.id, commission, pay_days: Number(form.pay_days) })) setOpen(false);
  }
  if (!open) return <Button look="quiet" small onClick={() => setOpen(true)} aria-label={`Write ${again ? "a new" : "a"} memo for ${model.name}`}>{again ? "Write a new one" : "Write a memo"}</Button>;
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Area label="What they’ll do" name="work" rows={3} maxLength={1000} required defaultValue={start.work} placeholder="Such as: two looks for the online shop, with hair and make-up on site" className="sm:col-span-2" />
      <Input label="Hours" name="hours" maxLength={200} required defaultValue={start.hours} placeholder="Such as: 9:00 to 17:00, with an hour for lunch" />
      <Input label="Your commission %" name="commission" inputMode="decimal" required defaultValue={String(start.commission / 100)} />
      <Input label="Expenses (optional)" name="expenses" maxLength={500} defaultValue={start.expenses} placeholder="Such as: train paid by the client" />
      <Input label="Days after the job until they’re paid" name="pay_days" type="number" min={0} max={365} required defaultValue={start.pay_days} />
      <Area label="Anything else they should know (optional)" name="other" rows={3} maxLength={1000} defaultValue={start.other} className="sm:col-span-2" />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><Button type="submit" small disabled={busy}>Put it on their page</Button><TextButton onClick={() => setOpen(false)}>Not now</TextButton></div>
    </form>
  );
}

export function WithdrawMemo({ path, id, name }: { path: string; id: string; name: string }) {
  const { send, busy, problem } = useSend();
  return <><TextButton disabled={busy} aria-label={`Take back the memo for ${name}`} onClick={() => { if (confirm(`Take back this memo? ${name} won’t see it any more.`)) void send("DELETE", `${path}/memos/${id}`); }}>Take it back</TextButton><Problem>{problem}</Problem></>;
}
