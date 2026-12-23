"use client";

import type { FormEvent } from "react";
import type { ScheduleItem } from "@/lib/platform/bookings/types";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { useRows } from "./use-rows";

export function ScheduleForm({ path, start, firstDay }: { path: string; start: ScheduleItem[]; firstDay: string }) {
  const { rows, changed, saved, add, remove, change } = useRows(start);
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await send("PUT", `${path}/schedule`, { items: rows })) saved();
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      {rows.length === 0 && <p className="text-soft">Nothing planned yet. Add hair, make-up, shooting and wrap times.</p>}
      {rows.map((row, i) => (
        <fieldset key={row.key} className="grid gap-3 rounded-[10px] bg-card p-4 sm:grid-cols-2">
          <legend className="sr-only">Line {i + 1}</legend>
          <Input label="Day" type="date" required value={row.day} onChange={(e) => change(row.key, { day: e.target.value })} />
          <Input label="Time" type="time" value={row.time} onChange={(e) => change(row.key, { time: e.target.value })} />
          <Input label="What happens" required maxLength={300} value={row.what} onChange={(e) => change(row.key, { what: e.target.value })} />
          <Input label="Where" maxLength={200} value={row.place} onChange={(e) => change(row.key, { place: e.target.value })} />
          <TextButton className="justify-self-start" aria-label={`Remove line ${i + 1}`} onClick={() => remove(row.key)}>Remove</TextButton>
        </fieldset>
      ))}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button small look="quiet" onClick={() => add({ day: rows.at(-1)?.day ?? firstDay, time: "", what: "", place: "" })}>Add a line</Button>
        {changed && <Button type="submit" small look="red" disabled={busy}>Save schedule</Button>}
      </div>
    </form>
  );
}
