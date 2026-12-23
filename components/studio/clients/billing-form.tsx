"use client";

import { type FormEvent, useState } from "react";
import type { Billing } from "@/lib/platform/clients/types";
import { Area, Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { typed } from "./form";

export function BillingForm({ org, id, billing }: { org: string; id: string; billing: Billing | null }) {
  const { send, busy, problem } = useSend();
  const [saved, setSaved] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const { terms_days, ...rest } = typed(event);
    if (await send("PUT", `${org}/clients/${id}/billing`, { ...rest, terms_days: terms_days ? Number(terms_days) : null })) setSaved(true);
  };
  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="grid gap-4">
      <Area label="Billing address" name="address" rows={4} maxLength={500} defaultValue={billing?.address} />
      <Input label="Tax number" name="tax_number" maxLength={40} defaultValue={billing?.tax_number} />
      <Input label="Days they have to pay" name="terms_days" type="number" min={0} max={365} step={1} defaultValue={billing?.terms_days ?? ""} />
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" small disabled={busy}>Save billing details</Button><span role="status">{saved && "Saved."}</span></div>
      <Problem>{problem}</Problem>
    </form>
  );
}
