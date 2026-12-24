"use client";

import { type FormEvent, useState } from "react";
import { readMoney } from "@/lib/platform/money";
import type { MotherAgency } from "@/lib/platform/money/mothers";
import { type Named, Pick } from "../pick";
import { Area, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

const values = (event: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;

export function MotherForm({ handle, agency }: { handle: string; agency?: MotherAgency }) {
  const { send, busy, problem } = useSend();
  const [saved, setSaved] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = values(event);
    setSaved(false);
    if (agency) return setSaved(Boolean(await send("PUT", `${handle}/money/mothers/${agency.id}`, form)));
    const made = await send<{ id: string }>("POST", `${handle}/money/mothers`, form, false);
    if (made) location.assign(`/studio/${handle}/money/mothers/${made.id}`);
  }
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
      <Input label="Name" name="name" required maxLength={120} defaultValue={agency?.name} />
      <Input label="Email (optional)" name="email" type="email" maxLength={200} defaultValue={agency?.email} />
      <Input label="Phone (optional)" name="phone" type="tel" maxLength={40} defaultValue={agency?.phone} />
      <Area label="Notes (optional)" name="notes" rows={2} maxLength={2000} defaultValue={agency?.notes} className="sm:col-span-3" />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3"><Button type="submit" small disabled={busy}>{agency ? "Save" : "Add agency"}</Button><span role="status">{saved && "Saved."}</span></div>
    </form>
  );
}

export function MotherModelForm({ handle, id, models, today }: { handle: string; id: string; models: Named[]; today: string }) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = values(event);
    const rate = readMoney(form.rate);
    if (!rate || rate > 10_000) return setProblem("Their share should be a percentage, such as 10 or 7.5.");
    if (await send("POST", `${handle}/money/mothers/${id}/models`, { ...form, rate })) setRound(round + 1);
  }
  return (
    <form key={round} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Pick label="Model" name="model_id" options={models} empty="Choose a model" required defaultValue="" />
      <Input label="From" name="from_on" type="date" required defaultValue={today} />
      <Input label="Their share, in %" name="rate" inputMode="decimal" required />
      <Pick label="Of what" name="share_of" options={[["fee", "The model’s whole fee"], ["commission", "Your commission"]]} />
      <Problem>{problem}</Problem>
      <Button type="submit" small disabled={busy} className="justify-self-start sm:col-span-2">Add model</Button>
    </form>
  );
}

export function EndMotherModel({ handle, id, link, name, today }: { handle: string; id: string; link: string; name: string; today: string }) {
  const { send, busy, problem } = useSend();
  const [open, setOpen] = useState(false);
  if (!open) return <TextButton className="print:hidden" aria-label={`End the agreement for ${name}`} onClick={() => setOpen(true)}>End it</TextButton>;
  return (
    <form onSubmit={(event) => { event.preventDefault(); void send("PUT", `${handle}/money/mothers/${id}/models/${link}`, values(event)).then((done) => done && setOpen(false)); }} className="flex flex-wrap items-end gap-2">
      <Input label={`Last day for ${name}`} name="until" type="date" required defaultValue={today} />
      <Button type="submit" small disabled={busy}>End it</Button><TextButton onClick={() => setOpen(false)}>Not now</TextButton>
      <Problem>{problem}</Problem>
    </form>
  );
}

export function PayMother({ handle, id, owed, today }: { handle: string; id: string; owed: number; today: string }) {
  const { send, busy, problem, setProblem } = useSend();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = values(event);
    const amount = readMoney(form.amount);
    if (!amount) return setProblem("The amount can’t be read. Use figures like 250 or 250.00.");
    await send("POST", `${handle}/money/mothers/${id}/payouts`, { ...form, amount });
  }
  return (
    <form key={owed} onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
      <Input label="Amount" name="amount" inputMode="decimal" required defaultValue={(owed / 100).toFixed(2)} />
      <Input label="Date" name="paid_on" type="date" required max={today} defaultValue={today} />
      <Input label="Note (optional)" name="note" maxLength={200} />
      <Problem>{problem}</Problem>
      <Button type="submit" small disabled={busy} className="justify-self-start sm:col-span-3">Record it</Button>
    </form>
  );
}

export function RemoveFrom({ path, about, ask, after, children }: { path: string; about: string; ask: string; after?: string; children: string }) {
  const { send, busy, problem } = useSend();
  const remove = async () => {
    if (confirm(ask) && (await send("DELETE", path, undefined, !after)) && after) location.assign(after);
  };
  return <><TextButton className="print:hidden" disabled={busy} aria-label={`${children}: ${about}`} onClick={remove}>{children}</TextButton><Problem>{problem}</Problem></>;
}
