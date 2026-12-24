"use client";

import { type FormEvent, useState } from "react";
import { afterDiscount, hundredths, lineSums, totals } from "@/lib/platform/money/sums";
import { lineFromRate, type Rate, rateText } from "@/lib/platform/money/rate-lines";
import { type Credit, creditWarnings } from "@/lib/platform/money/credit-words";
import type { DocumentRow, DraftLine, ExpenseRow } from "@/lib/platform/money/types";
import { moneyText, readMoney } from "@/lib/platform/money";
import { Area, Button, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { type Named, Pick } from "../pick";

export type DraftFields = Pick<DocumentRow, "client_id" | "job_id" | "bill_name" | "bill_details" | "reference" | "due_on" | "notes" | "terms">;
type Defaults = { tax_rate: number; commission: number; due_days: number };
type Line = { key: number; description: string; quantity: string; price: string; off: string; tax: string; model_id: string; commission: string; expense_id: string | null };
type Props = {
  handle: string; currency: string; kind: "quote" | "invoice"; id?: string; version?: number; start: DraftFields; lines: DraftLine[]; defaults: Defaults;
  clients: Named[]; jobs: (Named & { client: string | null })[]; models: Named[]; expenses: Pick<ExpenseRow, "id" | "client_id" | "description" | "amount">[]; rates: Rate[]; credit?: Credit[];
};

const toLine = (line: DraftLine, key: number): Line => ({ key, description: line.description, quantity: hundredths(line.quantity), price: ((line.full_price ?? line.unit_price) / 100).toFixed(2), off: line.discount ? hundredths(line.discount) : "", tax: hundredths(line.tax_rate), model_id: line.model_id ?? "", commission: hundredths(line.commission), expense_id: line.expense_id });
/** What the server needs, or null where something isn't a number yet. Quantities and percentages are read the same way as pounds and pence. */
function fromLine(line: Line) {
  const [quantity, unit_price, tax_rate, commission, discount] = [line.quantity, line.price, line.tax || "0", line.model_id ? line.commission || "0" : "0", line.off || "0"].map(readMoney);
  return quantity === null || unit_price === null || tax_rate === null || commission === null || discount === null || discount > 10_000 ? null : { description: line.description, quantity, unit_price, discount, tax_rate, commission, model_id: line.model_id || null, expense_id: line.expense_id };
}

const sumsOf = (line: NonNullable<ReturnType<typeof fromLine>>) => lineSums({ ...line, unit_price: afterDiscount(line.unit_price, line.discount) });

/** Writes and changes a draft quote or invoice. */
export function Editor({ handle, currency, kind, id, version: startVersion = 1, start, lines: startLines, defaults, clients, jobs, models, expenses, rates, credit = [] }: Props) {
  const { send, busy, problem, setProblem } = useSend();
  const [version, setVersion] = useState(startVersion);
  const [fields, setFields] = useState(start);
  const [nextKey, setNextKey] = useState(startLines.length + 1);
  const blank = (key: number): Line => ({ key, description: "", quantity: "1", price: "", off: "", tax: hundredths(defaults.tax_rate), model_id: "", commission: hundredths(defaults.commission), expense_id: null });
  const [lines, setLines] = useState<Line[]>(() => (startLines.length ? startLines.map(toLine) : [blank(0)]));
  const [saved, setSaved] = useState(false);

  const set = (part: Partial<DraftFields>) => { setSaved(false); setFields((now) => ({ ...now, ...part })); };
  const setLine = (key: number, part: Partial<Line>) => { setSaved(false); setLines((now) => now.map((line) => (line.key === key ? { ...line, ...part } : line))); };
  const add = (part: Partial<Line> = {}) => { setSaved(false); setLines((now) => [...now, { ...blank(nextKey), ...part }]); setNextKey(nextKey + 1); };
  const remove = (key: number) => { setSaved(false); setLines((now) => now.filter((line) => line.key !== key)); };

  // A line nobody has typed in yet is replaced, so a new quote doesn't keep an empty first line.
  const addRate = (rate: Rate) => {
    const { description, unit_price } = lineFromRate(rate, sums.net, currency);
    if (!unit_price) return setProblem("Add the lines it’s a percentage of first.");
    setProblem("");
    setLines((now) => now.filter((line) => line.description || line.price || line.model_id));
    add({ description, price: (unit_price / 100).toFixed(2) });
  };

  const read = lines.map(fromLine);
  const sums = totals(read.flatMap((line) => (line ? [sumsOf(line)] : [])));
  const money = (amount: number) => moneyText(amount, currency);
  const rebills = expenses.filter((e) => e.client_id === fields.client_id && !lines.some((line) => line.expense_id === e.id));
  const word = kind === "quote" ? "quote" : "invoice";
  // A quote adds nothing to what they owe, so only being on stop or over already counts.
  const warnings = creditWarnings(credit.find((c) => c.client_id === fields.client_id) ?? null, currency, kind === "invoice" ? sums.total : 0);

  async function save() {
    const bad = read.findIndex((line) => !line);
    if (bad >= 0) { setProblem(`Line ${bad + 1} has a number that can’t be read. Use figures like 1, 1.5 or 250.00.`); return null; }
    const body = { ...fields, kind, version, lines: read };
    if (!id) {
      const made = await send<{ id: string }>("POST", `${handle}/money/documents`, body, false);
      if (made) location.assign(`/studio/${handle}/money/documents/${made.id}`);
      return null;
    }
    const answer = await send<{ version: number }>("PUT", `${handle}/money/documents/${id}`, body, false);
    if (!answer) return null;
    setVersion(answer.version);
    setSaved(true);
    return answer.version;
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void save(); };
  async function issue() {
    if (!confirm(`${warnings.map((warning) => `${warning}\n\n`).join("")}Issue this ${word}? It gets its number, and can’t be changed afterwards.`)) return;
    const at = await save();
    if (at && (await send("POST", `${handle}/money/documents/${id}/issue`, { version: at }, false))) location.reload();
  }
  async function drop() {
    if (confirm(`Delete this draft ${word}? You can’t get it back.`) && (await send("DELETE", `${handle}/money/documents/${id}`, undefined, false))) location.assign(`/studio/${handle}/money/${word}s`);
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <Card title="Who it’s for">
        <div className="grid gap-4 sm:grid-cols-2">
          <Pick label="Client" required empty="Choose a client" options={clients} value={fields.client_id ?? ""} onChange={(e) => {
            const client = clients.find((c) => c.value === e.target.value);
            set({ client_id: e.target.value || null, bill_name: client?.name ?? "" });
            setLines((now) => now.filter((line) => !line.expense_id)); // Expenses belong to one client.
          }} />
          <Pick label="Booking (optional)" empty="None" options={jobs.filter((job) => !fields.client_id || !job.client || job.client === fields.client_id)} value={fields.job_id ?? ""} onChange={(e) => set({ job_id: e.target.value || null })} />
          <Input label="Name to bill" maxLength={160} value={fields.bill_name} onChange={(e) => set({ bill_name: e.target.value })} />
          <Input label="Their reference or order number (optional)" maxLength={80} value={fields.reference} onChange={(e) => set({ reference: e.target.value })} />
          <Area label="Billing address (optional)" rows={3} maxLength={500} value={fields.bill_details} onChange={(e) => set({ bill_details: e.target.value })} />
          <Input label={kind === "quote" ? "Open until (optional)" : `Pay by (empty means ${defaults.due_days} days after it’s issued)`} type="date" value={fields.due_on ?? ""} onChange={(e) => set({ due_on: e.target.value || null })} />
        </div>
        {warnings.length > 0 && <ul role="status" className="mt-4 grid gap-1 rounded-[10px] border border-error p-4 font-semibold wrap-anywhere">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
        {!clients.length && <p className="mt-4">You have no clients yet. Add one under Clients first.</p>}
      </Card>

      <Card title="Lines">
        <ol className="grid gap-5">
          {lines.map((line, i) => {
            const sum = read[i] && sumsOf(read[i]);
            return (
              <li key={line.key} className="grid gap-3 border-b-2 border-line pb-5">
                <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_90px_130px_90px_90px]">
                  <legend className="sr-only">Line {i + 1}</legend>
                  <Input label="Description" className="col-span-2 sm:col-span-1" required maxLength={300} value={line.description} onChange={(e) => setLine(line.key, { description: e.target.value })} />
                  <Input label="Quantity" inputMode="decimal" required value={line.quantity} onChange={(e) => setLine(line.key, { quantity: e.target.value })} />
                  <Input label="Price each" inputMode="decimal" required placeholder="0.00" value={line.price} onChange={(e) => setLine(line.key, { price: e.target.value })} />
                  <Input label="% off" inputMode="decimal" value={line.off} onChange={(e) => setLine(line.key, { off: e.target.value })} />
                  <Input label="Tax %" inputMode="decimal" value={line.tax} onChange={(e) => setLine(line.key, { tax: e.target.value })} />
                  {models.length > 0 && !line.expense_id && <Pick label="Model this fee is for" className="col-span-2 sm:col-span-1" empty="None" options={models} value={line.model_id} onChange={(e) => setLine(line.key, { model_id: e.target.value })} />}
                  {line.model_id && <Input label="Your commission %" className="col-span-2" inputMode="decimal" value={line.commission} onChange={(e) => setLine(line.key, { commission: e.target.value })} />}
                </fieldset>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p>{sum ? <>{money(sum.net)}{sum.tax > 0 && ` + ${money(sum.tax)} tax`}</> : "Fill in the numbers"}{line.expense_id && ", from an expense"}</p>
                  <TextButton onClick={() => remove(line.key)} aria-label={`Remove line ${i + 1}`}>Remove</TextButton>
                </div>
              </li>
            );
          })}
        </ol>
        <Button className="mt-5" look="quiet" small disabled={lines.length >= 100} onClick={() => add()}>Add a line</Button>
        {rates.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-2">Add from your rates</h3>
            <ul className="flex flex-wrap gap-2">
              {rates.map((rate) => <li key={rate.id} className="min-w-0"><Button look="quiet" small disabled={lines.length >= 100} onClick={() => addRate(rate)}>{rate.name}, {rateText(rate, currency)}</Button></li>)}
            </ul>
          </div>
        )}
        {kind === "invoice" && rebills.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-2">Expenses to charge to this client</h3>
            <ul className="grid gap-1">
              {rebills.map((e) => <li key={e.id} className="flex flex-wrap items-center justify-between gap-3"><span>{e.description}, {money(e.amount)}</span><TextButton onClick={() => add({ description: e.description, price: (e.amount / 100).toFixed(2), expense_id: e.id })} aria-label={`Add ${e.description}`}>Add</TextButton></li>)}
            </ul>
          </div>
        )}
        <dl className="mt-6 ml-auto grid max-w-[320px] grid-cols-2 gap-y-1 [&_dd]:text-right [&_dd]:tabular-nums">
          <dt>Before tax</dt><dd>{money(sums.net)}</dd><dt>Tax</dt><dd>{money(sums.tax)}</dd><dt className="text-xl font-semibold">Total</dt><dd className="text-xl font-semibold">{money(sums.total)}</dd>
        </dl>
      </Card>

      <Card title="Words at the bottom">
        <div className="grid gap-4 sm:grid-cols-2">
          <Area label="Note to the client (optional)" rows={4} maxLength={2000} value={fields.notes} onChange={(e) => set({ notes: e.target.value })} />
          <Area label="Terms (optional)" rows={4} maxLength={2000} value={fields.terms} onChange={(e) => set({ terms: e.target.value })} />
        </div>
      </Card>

      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" look={id ? "quiet" : "red"} disabled={busy}>{id ? "Save draft" : `Save as a draft ${word}`}</Button>
        {id && <Button look="red" disabled={busy} onClick={issue}>Issue {word}</Button>}
        {id && <TextButton disabled={busy} onClick={drop}>Delete draft</TextButton>}
        <span role="status">{saved && "Saved."}</span>
      </div>
      {id && <p className="text-soft">Issuing doesn’t send anything. Afterwards you can print it, or make a private link and send that yourself.</p>}
    </form>
  );
}
