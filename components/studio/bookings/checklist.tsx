"use client";

import type { FormEvent } from "react";
import type { ChecklistItem, ItemKind } from "@/lib/platform/bookings/types";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

type Props = { path: string; kind: ItemKind; title: string; items: ChecklistItem[]; canWrite: boolean };

export function Checklist({ path, kind, title, items, canWrite }: Props) {
  const { send, busy, problem } = useSend();
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (await send("POST", `${path}/checklist`, { kind, label: new FormData(form).get("label") })) form.reset();
  };
  return (
    <div className="grid content-start gap-3">
      <h3 className="text-xl">{title}</h3>
      {items.length === 0 && <p className="text-soft">Nothing on this list yet.</p>}
      <ul>
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3">
            <label className="flex min-h-11 grow items-center gap-2.5">
              <input type="checkbox" className="size-5 flex-none accent-red" checked={item.done} disabled={!canWrite || busy} onChange={(e) => send("PUT", `${path}/checklist/${item.id}`, { done: e.target.checked })} />
              <span className={item.done ? "text-soft line-through" : undefined}>{item.label}</span>
            </label>
            {canWrite && <TextButton disabled={busy} aria-label={`Remove ${item.label}`} onClick={() => send("DELETE", `${path}/checklist/${item.id}`)}>Remove</TextButton>}
          </li>
        ))}
      </ul>
      {canWrite && (
        <form onSubmit={add} className="flex items-end gap-2.5">
          <Input label={`Add to ${title.toLowerCase()}`} name="label" maxLength={200} required className="grow" />
          <Button type="submit" small disabled={busy}>Add</Button>
        </form>
      )}
      <Problem>{problem}</Problem>
    </div>
  );
}
