"use client";

import { type FormEvent, useState } from "react";
import { type Choice, Pick } from "@/components/studio/pick";
import { Button, Input, Problem } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import { MAX_FILE } from "@/lib/platform/files/types";
import { readMoney } from "@/lib/platform/money";

/** Asks the agency to pay back something the model paid for. */
export function SendCost({ path, jobs, today, currency }: { path: string; jobs: Choice[]; today: string; currency: string }) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  const [sent, setSent] = useState("");
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSent("");
    const form = new FormData(event.currentTarget);
    const amount = readMoney(String(form.get("amount")));
    if (!amount) return setProblem("The amount can’t be read. Use figures like 25 or 25.00.");
    form.set("amount", String(amount));
    const file = form.get("file");
    if (file instanceof File && file.size > MAX_FILE) return setProblem("That file is too big. The most is 4 MB.");
    if (!(await send("POST", path, form))) return;
    setSent("Sent. Your agency has been told.");
    setRound(round + 1);
  };
  return (
    <form key={round} onSubmit={add} className="grid gap-4 sm:grid-cols-2">
      <Input label="What it was for" name="what" required maxLength={200} placeholder="Such as: train to the fitting" />
      <Input label={`Amount, in ${currency}`} name="amount" inputMode="decimal" required placeholder="0.00" />
      <Input label="Day you paid" name="spent_on" type="date" required max={today} defaultValue={today} />
      <Pick label="Job (optional)" name="job_id" empty="Not for one job" options={jobs} />
      <Input label="Receipt (a photo or PDF)" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="sm:col-span-2" />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><Button type="submit" disabled={busy}>{busy ? "Sending…" : "Ask for it back"}</Button><span role="status">{sent}</span></div>
      <Problem>{problem}</Problem>
    </form>
  );
}
