"use client";

import { type FormEvent, useState } from "react";
import { dayName } from "@/lib/format";
import { creditTax } from "@/lib/platform/money/sums";
import { type LinkRow, type PaymentRow, paymentMethods } from "@/lib/platform/money/types";
import { moneyText, readMoney } from "@/lib/platform/money";
import { Button, Card, Input, Problem, Select, TextButton } from "../ui";
import { useSend } from "../use-send";
import { Choice } from "./parts";

const formValues = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>; };
const badAmount = "The amount can’t be read. Use figures like 250 or 250.00.";

export function Payments({ handle, id, currency, balance, paid, payments, today, open }: { handle: string; id: string; currency: string; balance: number; paid: number; payments: PaymentRow[]; today: string; open: boolean }) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0); // Empties the form after each one.
  const money = (amount: number) => moneyText(amount, currency);
  const choices = [...(balance > 0 ? [{ value: "payment", label: "Payment from the client" }] : []), ...(paid > 0 ? [{ value: "refund", label: "Refund to the client" }] : [])];
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = formValues(event);
    const amount = readMoney(form.amount);
    if (!amount) return setProblem(badAmount);
    if (await send("POST", `${handle}/money/documents/${id}/payments`, { ...form, amount })) setRound(round + 1);
  }
  const remove = (payment: PaymentRow) => confirm(`Delete this ${payment.kind} of ${money(payment.amount)}? Only do this if it was entered by mistake.`) && send("DELETE", `${handle}/money/payments/${payment.id}`);
  return (
    <Card title="Payments">
      {payments.length > 0 ? (
        <ul className="mb-5 grid gap-1">
          {payments.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4"><span>{dayName(p.paid_on, "en", "short")}: {p.kind === "refund" && "refund of "}<b className="tabular-nums">{money(p.amount)}</b>, {p.method.toLowerCase()}{p.note && `, ${p.note}`}</span><TextButton disabled={busy} onClick={() => remove(p)} aria-label={`Delete the ${p.kind} of ${money(p.amount)}`}>Delete</TextButton></li>)}
        </ul>
      ) : <p className="mb-5">Nothing has been recorded yet.</p>}
      {open && choices.length > 0 && (
        <form key={round} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Choice label="What happened" name="kind" options={choices} />
          <Input label="Amount" name="amount" inputMode="decimal" required defaultValue={(Math.abs(balance || paid) / 100).toFixed(2)} />
          <Input label="Date" name="paid_on" type="date" required max={today} defaultValue={today} />
          <Select label="How" name="method" options={paymentMethods} />
          <Input label="Note (only you see this)" name="note" maxLength={200} className="sm:col-span-2" />
          <Button type="submit" small disabled={busy} className="justify-self-start">Record it</Button>
        </form>
      )}
      <Problem className="mt-3 font-semibold text-error empty:hidden">{problem}</Problem>
      <p className="mt-4 text-soft">This only keeps a record. No money is moved from here.</p>
    </Card>
  );
}

export type Creditable = { id: string; description: string; tax_rate: number; line: { net: number; tax: number }; before: { net: number; tax: number } };
export function CreditForm({ handle, id, currency, lines }: { handle: string; id: string; currency: string; lines: Creditable[] }) {
  const { send, busy, problem, setProblem } = useSend();
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const left = (l: Creditable) => l.line.net - l.before.net;
  const parts = lines.flatMap((l) => (amounts[l.id]?.trim() ? [{ line: l, amount: readMoney(amounts[l.id]) }] : []));
  const total = parts.reduce((sum, { line, amount }) => sum + (amount && amount <= left(line) ? amount + creditTax(line.line, line.before, amount) : 0), 0);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!parts.length) return setProblem("Enter an amount to credit.");
    if (parts.some((p) => !p.amount)) return setProblem(badAmount);
    if (!confirm(`Make a credit note for ${moneyText(total, currency)}? It can’t be changed or undone.`)) return;
    const made = await send<{ id: string }>("POST", `${handle}/money/documents/${id}/credit`, { reason, lines: parts.map((p) => ({ line_id: p.line.id, amount: p.amount })) }, false);
    if (made) location.assign(`/studio/${handle}/money/documents/${made.id}`);
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p>Enter how much of each line to take off, before tax. The tax is worked out for you.</p>
      {lines.filter((l) => left(l) > 0).map((l) => (
        <div key={l.id} className="flex flex-wrap items-end gap-3">
          <Input label={`${l.description} (${moneyText(left(l), currency)} left)`} className="grow basis-60" inputMode="decimal" value={amounts[l.id] ?? ""} onChange={(e) => setAmounts({ ...amounts, [l.id]: e.target.value })} />
          <TextButton onClick={() => setAmounts({ ...amounts, [l.id]: (left(l) / 100).toFixed(2) })} aria-label={`Credit all of ${l.description}`}>All of it</TextButton>
        </div>
      ))}
      <Input label="Reason (printed on the credit note)" required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      <p>Total to credit, with tax: <b className="tabular-nums">{moneyText(total, currency)}</b></p>
      <Problem>{problem}</Problem>
      <Button type="submit" small disabled={busy} className="justify-self-start">Make a credit note</Button>
    </form>
  );
}

export function VoidForm({ handle, id, word }: { handle: string; id: string; word: string }) {
  const { send, busy, problem } = useSend();
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = formValues(event);
    if (confirm(`Void this ${word}? It keeps its number but no longer counts. This can’t be undone.`)) await send("POST", `${handle}/money/documents/${id}/void`, form);
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <Input label="Reason (only you see this)" name="reason" required maxLength={300} />
      <Problem>{problem}</Problem>
      <Button type="submit" look="quiet" small disabled={busy} className="justify-self-start">Void this {word}</Button>
    </form>
  );
}

export function AnswerForm({ handle, id }: { handle: string; id: string }) {
  const { send, busy, problem } = useSend();
  const submit = (event: FormEvent<HTMLFormElement>) => void send("POST", `${handle}/money/documents/${id}/answer`, formValues(event));
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p>If the client answered by phone or email, record it here.</p>
      <Choice label="Their answer" name="answer" options={[{ value: "accepted", label: "Accepted" }, { value: "declined", label: "Declined" }]} />
      <Input label="Who answered" name="name" required maxLength={80} />
      <Problem>{problem}</Problem>
      <Button type="submit" small disabled={busy} className="justify-self-start">Record the answer</Button>
    </form>
  );
}

export function ShareLinks({ handle, id, links }: { handle: string; id: string; links: LinkRow[] }) {
  const { send, busy, problem } = useSend();
  const [made, setMade] = useState("");
  const [copied, setCopied] = useState(false);
  async function create(event: FormEvent<HTMLFormElement>) {
    const answer = await send<{ path: string }>("POST", `${handle}/money/documents/${id}/links`, { days: Number(formValues(event).days) });
    if (answer) { setMade(location.origin + answer.path); setCopied(false); }
  }
  const copy = () => navigator.clipboard.writeText(made).then(() => setCopied(true), () => setCopied(false));
  return (
    <Card title="Private link">
      <p className="mb-4">Anyone with the link can see this document. Nothing is sent for you: copy it into your own email or message.</p>
      <form onSubmit={create} className="flex flex-wrap items-end gap-3">
        <Choice label="Works for" name="days" defaultValue="30" options={[7, 30, 90, 365].map((n) => ({ value: String(n), label: `${n} days` }))} />
        <Button type="submit" small disabled={busy}>Make a link</Button>
      </form>
      {made && (
        <div className="mt-4 grid gap-2">
          <Input label="Copy this now. It isn’t shown again." readOnly value={made} onFocus={(e) => e.target.select()} />
          <div className="flex items-center gap-3"><Button look="quiet" small icon="copy" onClick={copy}>Copy</Button><span role="status">{copied && "Copied."}</span></div>
        </div>
      )}
      {links.length > 0 && (
        <ul className="mt-5 grid gap-1">
          {links.map((link) => {
            const ends = new Date(link.expires_at).toISOString().slice(0, 10);
            return <li key={link.id} className="flex flex-wrap items-center justify-between gap-x-4"><span>Works until {dayName(ends, "en", "short")}</span><TextButton disabled={busy} onClick={() => { if (confirm("Cancel this link? Anyone using it will no longer see the document.")) void send("DELETE", `${handle}/money/links/${link.id}`); }} aria-label={`Cancel the link that works until ${ends}`}>Cancel link</TextButton></li>;
          })}
        </ul>
      )}
      <Problem className="mt-3 font-semibold text-error empty:hidden">{problem}</Problem>
    </Card>
  );
}
