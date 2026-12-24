"use client";

import { type FormEvent, useState } from "react";
import { moneyText, readMoney } from "@/lib/platform/money";
import { Button, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

export type Choice = { id: string; name: string; owed: number; ready: number; bank: string; warn: string };
type Row = { on: boolean; amount: string };
const typed = (amount: number) => (amount / 100).toFixed(2);

/** Chooses who is paid and how much. `run` is the draft being changed. */
export function RunForm({ handle, currency, choices, reference, run, start }: { handle: string; currency: string; choices: Choice[]; reference: string; run?: { id: string; version: number }; start?: Record<string, number> }) {
  const { send, busy, problem, setProblem } = useSend();
  // A new run starts with what clients have already paid for.
  const [rows, setRows] = useState<Record<string, Row>>(() => Object.fromEntries(choices.map((c) => [c.id, start ? { on: c.id in start, amount: typed(start[c.id] ?? c.owed) } : { on: c.ready > 0, amount: typed(c.ready || c.owed) }])));
  const set = (id: string, part: Partial<Row>) => setRows((now) => ({ ...now, [id]: { ...now[id], ...part } }));
  const fill = (amount: (choice: Choice) => number) => setRows(Object.fromEntries(choices.map((c) => [c.id, { on: amount(c) > 0, amount: typed(amount(c) || c.owed) }])));
  const chosen = choices.filter((c) => rows[c.id].on).map((c) => ({ choice: c, amount: readMoney(rows[c.id].amount) }));
  const total = chosen.reduce((sum, { amount }) => sum + (amount ?? 0), 0);
  const money = (amount: number) => moneyText(amount, currency);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const bad = chosen.find(({ amount }) => !amount);
    if (bad) return setProblem(`The amount for ${bad.choice.name} can’t be read. Use figures like 250 or 250.00.`);
    const over = chosen.find(({ choice, amount }) => amount! > choice.owed);
    if (over) return setProblem(`${over.choice.name} is owed ${money(over.choice.owed)}. Pay that or less.`);
    const body = { reference: new FormData(event.currentTarget).get("reference"), version: run?.version, lines: chosen.map(({ choice, amount }) => ({ model_id: choice.id, amount })) };
    const made = await send<{ id: string }>(run ? "PUT" : "POST", `${handle}/money/runs${run ? `/${run.id}` : ""}`, body, false);
    if (made) location.assign(`/studio/${handle}/money/runs/${made.id}`);
  }
  return (
    <form onSubmit={submit} className="grid gap-5">
      <Card title="Who and how much">
        <div className="mb-2 flex flex-wrap gap-x-5">
          <TextButton onClick={() => fill((c) => c.ready)}>What clients have paid for</TextButton>
          <TextButton onClick={() => fill((c) => c.owed)}>All that’s owed</TextButton>
          <TextButton onClick={() => fill(() => 0)}>Nobody</TextButton>
        </div>
        <ul>
          {choices.map((c) => (
            <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-x-4 border-t border-line py-3 first:border-0">
              <div className="min-w-0">
                <label className="flex min-h-11 items-center gap-2.5 font-semibold wrap-anywhere"><input type="checkbox" checked={rows[c.id].on} onChange={(e) => set(c.id, { on: e.target.checked })} className="size-5 flex-none accent-ink" />{c.name}</label>
                <p className="text-sm text-soft">{`Owed ${money(c.owed)}. Clients have paid for ${money(c.ready)} of it. ${c.bank}`}</p>
                {c.warn && <p className="text-sm font-semibold">{c.warn}</p>}
              </div>
              <Input label="Amount" aria-label={`Amount for ${c.name}`} inputMode="decimal" disabled={!rows[c.id].on} value={rows[c.id].amount} onChange={(e) => set(c.id, { amount: e.target.value })} />
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <Input label="Reference, for the bank and for models to see" name="reference" required maxLength={18} defaultValue={reference} className="max-w-sm" />
        <p className="mt-4 text-lg" role="status">{`${chosen.length === 1 ? "1 model" : `${chosen.length} models`}, `}<b className="tabular-nums">{money(total)}</b></p>
      </Card>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={busy || !chosen.length}>Save and check it</Button><span className="text-soft">Nothing is paid or recorded yet.</span></div>
    </form>
  );
}
