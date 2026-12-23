"use client";

import type { FormEvent } from "react";
import type { Contact } from "@/lib/platform/bookings/types";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { useRows } from "./use-rows";

export function ContactsForm({ path, start }: { path: string; start: Contact[] }) {
  const { rows, changed, saved, add, remove, change } = useRows(start);
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await send("PUT", `${path}/contacts`, { items: rows })) saved();
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      {rows.length === 0 && <p className="text-soft">Nobody yet. Add who to call on the day.</p>}
      {rows.map((row, i) => (
        <fieldset key={row.key} className="grid gap-3 rounded-[10px] bg-card p-4 sm:grid-cols-2">
          <legend className="sr-only">Contact {i + 1}</legend>
          <Input label="Name" required maxLength={100} value={row.name} onChange={(e) => change(row.key, { name: e.target.value })} />
          <Input label="Job on the day" maxLength={100} value={row.role} onChange={(e) => change(row.key, { role: e.target.value })} />
          <Input label="Phone" type="tel" maxLength={40} value={row.phone} onChange={(e) => change(row.key, { phone: e.target.value })} />
          <Input label="Email" type="email" maxLength={200} value={row.email} onChange={(e) => change(row.key, { email: e.target.value })} />
          <label className="flex min-h-11 items-center gap-2.5 sm:col-span-2"><input type="checkbox" className="size-5 flex-none accent-red" checked={row.show_details} onChange={(e) => change(row.key, { show_details: e.target.checked })} />Show their phone and email on the call sheet</label>
          <TextButton className="justify-self-start" aria-label={`Remove ${row.name || `contact ${i + 1}`}`} onClick={() => remove(row.key)}>Remove</TextButton>
        </fieldset>
      ))}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button small look="quiet" onClick={() => add({ name: "", role: "", phone: "", email: "", show_details: false })}>Add a contact</Button>
        {changed && <Button type="submit" small look="red" disabled={busy}>Save contacts</Button>}
      </div>
    </form>
  );
}
