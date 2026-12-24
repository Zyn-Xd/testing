"use client";

import type { FormEvent } from "react";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

/** Marks a run as paid, after saying once more how much and to how many. */
export function MarkPaid({ path, version, today, about }: { path: string; version: number; today: string; about: string }) {
  const { send, busy, problem } = useSend();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const paid_on = new FormData(event.currentTarget).get("paid_on");
    if (confirm(`Have you sent this from your bank? This records ${about}.`)) void send("POST", `${path}/pay`, { version, paid_on });
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <Input label="Day it was paid" name="paid_on" type="date" required max={today} defaultValue={today} />
      <Button type="submit" disabled={busy}>Mark as paid</Button>
      <Problem className="w-full font-semibold text-error empty:hidden">{problem}</Problem>
    </form>
  );
}
