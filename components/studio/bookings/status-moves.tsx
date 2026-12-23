"use client";

import { type FormEvent, useState } from "react";
import { movesFrom } from "@/lib/platform/bookings/status";
import type { JobStatus } from "@/lib/platform/types";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

type Props = { path: string; status: JobStatus; today: string; warnings: string[] };

/** The buttons that move a booking on. Options ask how long they hold, cancelling asks why, and confirming shows any warnings first. */
export function StatusMoves({ path, status, today, warnings }: Props) {
  const { send, busy, problem } = useSend();
  const [asking, setAsking] = useState<JobStatus | null>(null);
  const move = async (to: JobStatus, more: Record<string, FormDataEntryValue> = {}) => {
    if (await send("POST", `${path}/status`, { from: status, to, ...more })) setAsking(null);
  };
  const choose = (to: JobStatus) => (to === "option" || to === "cancelled" || (to === "confirmed" && warnings.length > 0) ? setAsking(to) : move(to));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (asking) move(asking, Object.fromEntries(new FormData(event.currentTarget)));
  };
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2.5">
        {movesFrom(status).map(([to, name]) => <Button key={to} small look={to === "confirmed" || to === "done" ? "red" : "quiet"} disabled={busy} aria-expanded={asking === to || undefined} onClick={() => choose(to)}>{name}</Button>)}
      </div>
      {asking && (
        <form key={asking} onSubmit={submit} className="grid max-w-[460px] gap-4 rounded-[10px] bg-card p-5">
          {asking === "option" && <Input autoFocus label="Hold the options until (leave empty for no end)" name="until" type="date" min={today} />}
          {asking === "cancelled" && <Input autoFocus label="Why? (optional)" name="reason" maxLength={300} />}
          {asking === "confirmed" && <ul role="alert" className="grid gap-1">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" small disabled={busy}>{asking === "option" ? "Place options" : asking === "cancelled" ? "Cancel the booking" : "Confirm anyway"}</Button>
            <Button small look="quiet" onClick={() => setAsking(null)}>Not now</Button>
          </div>
        </form>
      )}
      <Problem>{problem}</Problem>
    </div>
  );
}
