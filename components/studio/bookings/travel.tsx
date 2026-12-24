"use client";

import type { FormEvent } from "react";
import { type Travel, travelKinds, travelNames } from "@/lib/platform/bookings/travel-words";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "../pick";
import { useRows } from "./use-rows";

type Props = { path: string; start: Travel[]; firstDay: string; models: { value: string; name: string }[] };
const blank = (day: string): Travel => ({ model_id: null, kind: "train", what: "", starts_on: day, starts_at: "", ends_on: null, ends_at: "", place_from: "", place_to: "", reference: "" });

export function TravelForm({ path, start, firstDay, models }: Props) {
  const { rows, changed, saved, add, remove, change } = useRows(start);
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await send("PUT", `${path}/travel`, { items: rows })) saved();
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      {rows.length === 0 && <p className="text-soft">No journeys or hotels yet.</p>}
      {rows.map((row, i) => {
        const stay = row.kind === "stay";
        const set = (part: Partial<Travel>) => change(row.key, part);
        return (
          <fieldset key={row.key} className="grid gap-3 rounded-[10px] bg-card p-4 sm:grid-cols-2">
            <legend className="sr-only">Travel {i + 1}</legend>
            <Pick label="Kind" value={row.kind} onChange={(e) => set({ kind: e.target.value as Travel["kind"] })} options={travelKinds.map((value) => ({ value, name: travelNames[value] }))} />
            <Pick label="For" value={row.model_id ?? ""} onChange={(e) => set({ model_id: e.target.value || null })} empty="Everyone" options={models} />
            <Input label={stay ? "Name of the place" : "Which one"} required maxLength={200} value={row.what} onChange={(e) => set({ what: e.target.value })} />
            <Input label="Booking reference" maxLength={100} value={row.reference} onChange={(e) => set({ reference: e.target.value })} />
            <Input label={stay ? "Address" : "From"} maxLength={200} value={row.place_from} onChange={(e) => set({ place_from: e.target.value })} className={stay ? "sm:col-span-2" : undefined} />
            {!stay && <Input label="To" maxLength={200} value={row.place_to} onChange={(e) => set({ place_to: e.target.value })} />}
            <Input label={stay ? "Arrive" : "Leaves on"} type="date" required value={row.starts_on} onChange={(e) => set({ starts_on: e.target.value })} />
            <Input label="At" type="time" value={row.starts_at} onChange={(e) => set({ starts_at: e.target.value })} />
            <Input label={stay ? "Leave" : "Gets in on (if another day)"} type="date" min={row.starts_on} value={row.ends_on ?? ""} onChange={(e) => set({ ends_on: e.target.value || null })} />
            <Input label="At" type="time" value={row.ends_at} onChange={(e) => set({ ends_at: e.target.value })} />
            <TextButton className="justify-self-start" aria-label={`Remove travel ${i + 1}`} onClick={() => remove(row.key)}>Remove</TextButton>
          </fieldset>
        );
      })}
      {rows.length > 0 && <p className="text-sm text-soft">Each model sees their own travel on their own page. References never show on the call sheet.</p>}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button small look="quiet" onClick={() => add(blank(rows.at(-1)?.starts_on ?? firstDay))}>Add travel</Button>
        {changed && <Button type="submit" small look="red" disabled={busy}>Save travel</Button>}
      </div>
    </form>
  );
}
