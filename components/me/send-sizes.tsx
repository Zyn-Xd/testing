"use client";

import { type FormEvent, useState } from "react";
import { Button, Input, Problem } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import { sizes } from "@/lib/platform/models/rules";
import type { DatedMeasurements } from "@/lib/platform/models/types";

/** Sends a full new set of measurements, starting from the last one. */
export function SendSizes({ path, latest, today }: { path: string; latest: DatedMeasurements | null; today: string }) {
  const { send, busy, problem } = useSend();
  const [said, setSaid] = useState("");
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaid("");
    const form = new FormData(event.currentTarget);
    const numbers = Object.fromEntries(sizes.map(({ key }) => [key, form.get(key) ? Number(form.get(key)) : null]));
    if (await send("PUT", path, { ...numbers, takenOn: form.get("takenOn"), hair: form.get("hair"), eyes: form.get("eyes") })) setSaid("Sent. Your agency has been told.");
  };
  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-3">
      <Input label="Day you measured" name="takenOn" type="date" max={today} defaultValue={today} required />
      {sizes.map(({ key, name, min, max }) => <Input key={key} label={key === "shoe" ? name : `${name} in cm`} name={key} type="number" min={min} max={max} step={0.5} defaultValue={latest?.[key] ?? ""} />)}
      <Input label="Hair" name="hair" maxLength={40} defaultValue={latest?.hair} />
      <Input label="Eyes" name="eyes" maxLength={40} defaultValue={latest?.eyes} />
      <Problem className="font-semibold text-error empty:hidden sm:col-span-3">{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3"><Button type="submit" small disabled={busy}>Send measurements</Button><span role="status">{said}</span></div>
    </form>
  );
}
