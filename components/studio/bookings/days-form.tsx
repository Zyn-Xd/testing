"use client";

import { type FormEvent, useState } from "react";
import { dayName } from "@/lib/format";
import type { BookingDay } from "@/lib/platform/bookings/day-times";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

/** A line for each day of a booking. What's left empty stays as the booking says. */
export function DaysForm({ path, start, usual }: { path: string; start: BookingDay[]; usual: { call_time: string; location: string } }) {
  const [rows, setRows] = useState(start);
  const [state, setState] = useState<"same" | "changed" | "saved">("same");
  const { send, busy, problem } = useSend();
  const change = (day: string, part: Partial<BookingDay>) => {
    setRows(rows.map((row) => (row.day === day ? { ...row, ...part } : row)));
    setState("changed");
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await send("PUT", `${path}/days`, { days: rows })) setState("saved");
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p className="text-soft">{`Fill in a day only if it differs. Otherwise it’s ${usual.call_time ? `call time ${usual.call_time}` : "without a call time"}${usual.location ? `, at ${usual.location}` : ""}. Days that stop being part of the booking are cleared.`}</p>
      <div className="grid max-h-[560px] gap-4 overflow-y-auto">
        {rows.map((row) => (
          <fieldset key={row.day} className="grid gap-3 rounded-[10px] bg-card p-4 sm:grid-cols-[140px_1fr]">
            <legend className="float-left mb-1 font-semibold sm:col-span-2">{dayName(row.day)}</legend>
            <Input label="Call time" type="time" value={row.call_time} onChange={(e) => change(row.day, { call_time: e.target.value })} />
            <Input label="Location" maxLength={300} value={row.location} onChange={(e) => change(row.day, { location: e.target.value })} />
          </fieldset>
        ))}
      </div>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3">{state === "changed" && <Button type="submit" small look="red" disabled={busy}>Save the days</Button>}<span role="status">{state === "saved" && "Saved."}</span></div>
    </form>
  );
}
