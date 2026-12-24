"use client";

import { type FormEvent, useState } from "react";
import { readMoney } from "@/lib/platform/money";
import { type Rate, rateText, type Unit, unitNames, units } from "@/lib/platform/money/rate-lines";
import { Pick } from "../pick";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

export function RateForm({ handle, rate, done }: { handle: string; rate?: Rate; done?: () => void }) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  const [unit, setUnit] = useState<Unit>(rate?.unit ?? "day");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const price = readMoney(form.price);
    if (!price) return setProblem("The price can’t be read. Use figures like 250 or 12.5.");
    if (!(await send(rate ? "PUT" : "POST", `${handle}/money/rates${rate ? `/${rate.id}` : ""}`, { ...form, price }))) return;
    if (done) done();
    else setRound(round + 1);
  }
  return (
    <form key={round} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Input label="Name" name="name" required maxLength={160} defaultValue={rate?.name} placeholder="Such as: online usage for a year" />
      <Pick label="What it’s for" name="unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} options={units.map((u) => [u, unitNames[u]] as const)} />
      <Input label={unit === "percent" ? "Percentage" : "Price before tax"} name="price" inputMode="decimal" required defaultValue={rate && (rate.price / 100).toFixed(2)} />
      <Input label="Note for your team (optional)" name="note" maxLength={300} defaultValue={rate?.note} />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><Button type="submit" small disabled={busy}>{rate ? "Save" : "Add rate"}</Button>{done && <TextButton onClick={done}>Not now</TextButton>}</div>
    </form>
  );
}

export function RateRow({ handle, rate, currency }: { handle: string; rate: Rate; currency: string }) {
  const { send, busy, problem } = useSend();
  const [open, setOpen] = useState(false);
  if (open) return <li className="border-t border-line py-5 first:border-0"><RateForm handle={handle} rate={rate} done={() => setOpen(false)} /></li>;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0">
      <span className="mr-auto min-w-0 wrap-anywhere"><b className="font-semibold">{rate.name}</b>{rate.note && <span className="block text-soft">{rate.note}</span>}</span>
      <span className="tabular-nums">{rateText(rate, currency)}</span>
      <TextButton aria-label={`Change ${rate.name}`} onClick={() => setOpen(true)}>Change</TextButton>
      <TextButton disabled={busy} aria-label={`Delete ${rate.name}`} onClick={() => { if (confirm(`Delete ${rate.name}? Quotes and invoices that used it stay as they are.`)) void send("DELETE", `${handle}/money/rates/${rate.id}`); }}>Delete</TextButton>
      <Problem>{problem}</Problem>
    </li>
  );
}
