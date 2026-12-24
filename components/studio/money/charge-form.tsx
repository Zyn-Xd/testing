"use client";

import { type FormEvent, useState } from "react";
import { readMoney } from "@/lib/platform/money";
import { chargeKinds, chargeNames } from "@/lib/platform/money/charge-kinds";
import { Pick } from "../pick";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

export function ChargeForm({ handle, modelId, today }: { handle: string; modelId: string; today: string }) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const amount = readMoney(form.amount);
    if (!amount) return setProblem("The amount can’t be read. Use figures like 250 or 250.00.");
    if (await send("POST", `${handle}/money/charges`, { ...form, amount, model_id: modelId })) setRound(round + 1);
  }
  return (
    <form key={round} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Pick label="Kind" name="kind" options={chargeKinds.map((kind) => [kind, chargeNames[kind]] as const)} />
      <Input label="What it was for" name="what" required maxLength={200} placeholder="Such as: test shoot prints" />
      <Input label="Amount" name="amount" inputMode="decimal" required placeholder="0.00" />
      <Input label="Date" name="charged_on" type="date" required max={today} defaultValue={today} />
      <Problem>{problem}</Problem>
      <Button type="submit" small look="quiet" disabled={busy} className="justify-self-start sm:col-span-2">Take it off what they’re owed</Button>
    </form>
  );
}

export function DeleteCharge({ handle, id, about }: { handle: string; id: string; about: string }) {
  const { send, busy, problem } = useSend();
  return (
    <>
      <TextButton className="print:hidden" disabled={busy} aria-label={`Delete ${about}`} onClick={() => { if (confirm(`Delete ${about}? Do this if it was a mistake, or they’ve paid it back.`)) void send("DELETE", `${handle}/money/charges/${id}`); }}>Delete</TextButton>
      <Problem>{problem}</Problem>
    </>
  );
}
