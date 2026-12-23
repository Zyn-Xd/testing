"use client";

import { type FormEvent, useState } from "react";
import { type ExpenseRow, expenseCategories } from "@/lib/platform/money/types";
import { readMoney } from "@/lib/platform/money";
import { Button, Input, Problem, Select, TextButton } from "../ui";
import { useSend } from "../use-send";
import { Choice, type Option } from "./parts";

export function ExpenseForm({ handle, clients, jobs, today, expense, onDone }: { handle: string; clients: Option[]; jobs: Option[]; today: string; expense?: ExpenseRow; onDone?: () => void }) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const amount = readMoney(form.amount);
    if (!amount) return setProblem("The amount can’t be read. Use figures like 25 or 25.00.");
    const done = await send(expense ? "PUT" : "POST", `${handle}/money/expenses${expense ? `/${expense.id}` : ""}`, { ...form, amount, rebill: form.rebill === "on" });
    if (done) { setRound(round + 1); onDone?.(); }
  }
  return (
    <form key={round} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Input label="What it was for" name="description" required maxLength={200} defaultValue={expense?.description} />
      <Input label="Amount, with any tax" name="amount" inputMode="decimal" required placeholder="0.00" defaultValue={expense && (expense.amount / 100).toFixed(2)} />
      <Input label="Date" name="spent_on" type="date" required defaultValue={expense?.spent_on ?? today} />
      <Select label="Category" name="category" options={expenseCategories} defaultValue={expense?.category} />
      <Input label="Paid to (optional)" name="supplier" maxLength={120} defaultValue={expense?.supplier} />
      <Choice label="Booking (optional)" name="job_id" empty="None" options={jobs} defaultValue={expense?.job_id ?? ""} />
      <Choice label="Client (optional)" name="client_id" empty="None" options={clients} defaultValue={expense?.client_id ?? ""} />
      <label className="flex min-h-12 items-center gap-2.5 self-end font-semibold"><input type="checkbox" name="rebill" defaultChecked={Boolean(expense?.rebill)} className="size-5 accent-red" />Charge this to the client</label>
      <Problem className="font-semibold text-error empty:hidden sm:col-span-2">{problem}</Problem>
      <div className="flex gap-3"><Button type="submit" small disabled={busy}>{expense ? "Save" : "Add expense"}</Button>{onDone && <TextButton onClick={onDone}>Close</TextButton>}</div>
    </form>
  );
}

/** The change and delete buttons on one expense. Once it's on an invoice it stays as it is. */
export function ExpenseActions(props: { handle: string; clients: Option[]; jobs: Option[]; today: string; expense: ExpenseRow }) {
  const { send, busy, problem } = useSend();
  const [open, setOpen] = useState(false);
  const { handle, expense } = props;
  if (open) return <div className="min-w-[280px]"><ExpenseForm {...props} onDone={() => setOpen(false)} /></div>;
  const remove = () => { if (confirm(`Delete “${expense.description}”? You can’t get it back.`)) void send("DELETE", `${handle}/money/expenses/${expense.id}`); };
  return (
    <>
      <TextButton onClick={() => setOpen(true)} aria-label={`Change ${expense.description}`}>Change</TextButton>
      <TextButton disabled={busy} onClick={remove} aria-label={`Delete ${expense.description}`}>Delete</TextButton>
      <Problem>{problem}</Problem>
    </>
  );
}
