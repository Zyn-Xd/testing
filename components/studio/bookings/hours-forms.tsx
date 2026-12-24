"use client";

import { type FormEvent, useState } from "react";
import type { HourLine, HourRules } from "@/lib/platform/bookings/hours";
import { readMoney } from "@/lib/platform/money";
import { type Named, Pick } from "../pick";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

const values = (event: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;

/** One day for one model. The times stay filled in afterwards, because most people on a job work the same day. */
export function HoursForm({ path, models, first, last }: { path: string; models: Named[]; first: string; last: string }) {
  const { send, busy, problem } = useSend();
  const [said, setSaid] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = values(event);
    setSaid("");
    if (await send("POST", `${path}/hours`, { ...form, break_minutes: Number(form.break_minutes) })) setSaid(`Saved for ${models.find((m) => m.value === form.model)?.name}.`);
  }
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
      <Pick label="Model" name="model" options={models} required />
      <Input label="Day" name="day" type="date" min={first} max={last} defaultValue={first} required />
      <Input label="Break, in minutes" name="break_minutes" type="number" min={0} max={600} defaultValue={60} required />
      <Input label="Started" name="starts" type="time" required />
      <Input label="Finished" name="ends" type="time" required />
      <Input label="Note (optional)" name="note" maxLength={300} />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3"><Button type="submit" small disabled={busy}>Save hours</Button><span role="status">{said}</span></div>
    </form>
  );
}

export function RulesForm({ path, rules }: { path: string; rules: HourRules }) {
  const { send, busy, problem, setProblem } = useSend();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { hours, rate } = values(event);
    const [day, percent] = [readMoney(hours), readMoney(rate)];
    if (day === null || percent === null) return setProblem("Use figures such as 8, 7.5 or 150.");
    await send("PUT", `${path}/hours`, { day_minutes: Math.round((day * 60) / 100), rate: percent });
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <Input label="Hours in a full day" name="hours" inputMode="decimal" defaultValue={String(rules.day_minutes / 60)} required className="max-w-[170px]" />
      <Input label="Overtime, as % of an hour" name="rate" inputMode="decimal" defaultValue={String(rules.rate / 100)} required className="max-w-[210px]" />
      <Button type="submit" small look="quiet" disabled={busy}>Save</Button>
      <Problem>{problem}</Problem>
    </form>
  );
}

export function RemoveHours({ path, line, about }: { path: string; line: HourLine; about: string }) {
  const { send, busy, problem } = useSend();
  return <><TextButton className="print:hidden" disabled={busy} aria-label={`Take off the hours of ${about}`} onClick={() => { if (confirm(`Take off the hours of ${about}?`)) void send("DELETE", `${path}/hours/${line.id}`); }}>Take off</TextButton><Problem>{problem}</Problem></>;
}

export function InvoiceOvertime({ handle, id }: { handle: string; id: string }) {
  const { send, busy, problem } = useSend();
  const make = async () => {
    const made = await send<{ id: string }>("POST", `${handle}/bookings/${id}/hours/invoice`, {}, false);
    if (made) location.assign(`/studio/${handle}/money/documents/${made.id}`);
  };
  return <><Button small disabled={busy} onClick={make}>Make a draft invoice for the overtime</Button><Problem>{problem}</Problem></>;
}
