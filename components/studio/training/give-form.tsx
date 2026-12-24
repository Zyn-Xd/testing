"use client";

import { type FormEvent, useState } from "react";
import type { Group } from "@/lib/platform/training/given";
import { Pick } from "../pick";
import { Ticks } from "../ticks";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

/** Gives a guide to models, one by one or a whole group. */
export function GiveForm({ path, models, groups, today }: { path: string; models: { id: string; name: string }[]; groups: Group[]; today: string }) {
  const { send, busy, problem } = useSend();
  const [round, setRound] = useState(0);
  const [said, setSaid] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaid("");
    const form = new FormData(event.currentTarget);
    const made = await send<{ given: number; had: number }>("POST", path, { models: form.getAll("models"), group: form.get("group"), finish_by: form.get("finish_by") });
    if (!made) return;
    setSaid(`Given to ${made.given}.${made.had ? ` ${made.had} had it already.` : ""}`);
    setRound(round + 1);
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div key={round} className="contents">
        <Ticks legend="Models who don’t have it" name="models" options={models.map(({ id, name }) => ({ value: id, name }))} none="Every model has it." />
        <Pick label="Or a whole group" name="group" empty="Only the ones ticked" options={groups} />
        <Input label="Finish by (optional)" name="finish_by" type="date" min={today} />
      </div>
      <Problem>{problem}</Problem>
      <div className="col-span-full flex flex-wrap items-center gap-3"><Button type="submit" small disabled={busy}>Give it</Button><span role="status">{said}</span></div>
    </form>
  );
}
