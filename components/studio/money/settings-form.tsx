"use client";

import { type FormEvent, useState } from "react";
import { hundredths } from "@/lib/platform/money/sums";
import type { Settings } from "@/lib/platform/money/types";
import { readMoney } from "@/lib/platform/money";
import { Area, Button, Card, Input, Problem } from "../ui";
import { useSend } from "../use-send";

export function SettingsForm({ handle, settings, orgName }: { handle: string; settings: Settings; orgName: string }) {
  const { send, busy, problem, setProblem } = useSend();
  const [saved, setSaved] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const [tax_rate, commission] = [readMoney(form.tax_rate || "0"), readMoney(form.commission || "0")];
    if (tax_rate === null || commission === null) return setProblem("A percentage can’t be read. Use figures like 20 or 17.5.");
    setSaved(Boolean(await send("PUT", `${handle}/money/settings`, { ...form, tax_rate, commission, due_days: Number(form.due_days) })));
  }
  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="grid gap-5">
      <Card title="Your business">
        <p className="mb-4">Printed on quotes and invoices when you issue them. Changes here don’t alter ones already issued.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={`Business name (empty means ${orgName})`} name="business_name" maxLength={120} defaultValue={settings.business_name} />
          <Input label="Tax number (optional)" name="tax_number" maxLength={60} defaultValue={settings.tax_number} />
          <Area label="Address" name="address" rows={4} maxLength={500} defaultValue={settings.address} />
          <Area label="Bank details, as clients should see them" name="payment_details" rows={4} maxLength={500} defaultValue={settings.payment_details} />
        </div>
      </Card>
      <Card title="Used for new ones">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Tax %" name="tax_rate" inputMode="decimal" defaultValue={hundredths(settings.tax_rate)} />
          <Input label="Days to pay" name="due_days" type="number" min={0} max={365} required defaultValue={settings.due_days} />
          <Input label="Your commission from models %" name="commission" inputMode="decimal" defaultValue={hundredths(settings.commission)} />
          <Area label="Terms" name="terms" rows={5} maxLength={2000} defaultValue={settings.terms} className="sm:col-span-3" />
        </div>
      </Card>
      <Problem>{problem}</Problem>
      <div className="flex items-center gap-3"><Button type="submit" look="red" disabled={busy}>Save settings</Button><span role="status">{saved && "Saved."}</span></div>
    </form>
  );
}
