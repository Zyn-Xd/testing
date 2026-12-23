"use client";

import { type FormEvent, useState } from "react";
import { readMoney } from "@/lib/platform/money";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

export function PayoutForm({ handle, modelId, suggested, today }: { handle: string; modelId: string; suggested: number; today: string }) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const amount = readMoney(form.amount);
    if (!amount) return setProblem("The amount can’t be read. Use figures like 250 or 250.00.");
    if (await send("POST", `${handle}/money/payouts`, { ...form, amount, model_id: modelId })) setRound(round + 1);
  }
  return (
    <form key={`${round}-${suggested}`} onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
      <Input label="Amount" name="amount" inputMode="decimal" required defaultValue={suggested > 0 ? (suggested / 100).toFixed(2) : ""} />
      <Input label="Date" name="paid_on" type="date" required max={today} defaultValue={today} />
      <Input label="Note (optional)" name="note" maxLength={200} />
      <Problem className="font-semibold text-error empty:hidden sm:col-span-3">{problem}</Problem>
      <Button type="submit" small disabled={busy} className="justify-self-start">Record it</Button>
    </form>
  );
}

export function DeletePayout({ handle, id, about }: { handle: string; id: string; about: string }) {
  const { send, busy, problem } = useSend();
  return (
    <>
      <TextButton className="print:hidden" disabled={busy} onClick={() => { if (confirm(`Delete the payment of ${about}? Only do this if it was entered by mistake.`)) void send("DELETE", `${handle}/money/payouts/${id}`); }} aria-label={`Delete the payment of ${about}`}>Delete</TextButton>
      <Problem>{problem}</Problem>
    </>
  );
}
