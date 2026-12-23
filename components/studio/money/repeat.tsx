"use client";

import type { FormEvent } from "react";
import { dayName } from "@/lib/format";
import type { Repeat } from "@/lib/platform/money/repeats";
import { turnNames, turns } from "@/lib/platform/money/turns";
import { Button, Card, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { Choice } from "./parts";

/** Opens the draft that a button has just made. */
function useMade(handle: string) {
  const { send, busy, problem } = useSend();
  const make = async (path: string) => {
    const made = await send<{ id: string }>("POST", `${handle}/money/documents/${path}`, {}, false);
    if (made) location.assign(`/studio/${handle}/money/documents/${made.id}`);
  };
  return { make, busy, problem };
}

export function CopyButton({ handle, id }: { handle: string; id: string }) {
  const { make, busy, problem } = useMade(handle);
  return <><Button look="quiet" disabled={busy} onClick={() => make(`${id}/copy`)}>Copy as a new draft</Button><Problem>{problem}</Problem></>;
}

export function RepeatCard({ handle, id, repeat, today }: { handle: string; id: string; repeat: Repeat | null; today: string }) {
  const { send, busy, problem } = useSend();
  const next = useMade(handle);
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send("PUT", `${handle}/money/documents/${id}/repeat`, Object.fromEntries(new FormData(event.currentTarget)));
  };
  if (repeat) {
    const due = repeat.next_on <= today;
    return (
      <Card title="Repeats">
        <p>{turnNames[repeat.every_months]}. The next one is {due ? "due now" : `due ${dayName(repeat.next_on)}`}.</p>
        <Problem>{problem || next.problem}</Problem>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {due && <Button small disabled={next.busy} onClick={() => next.make(`${id}/repeat-now`)}>Make the next one</Button>}
          <Button look="quiet" small disabled={busy} onClick={() => send("DELETE", `${handle}/money/documents/${id}/repeat`)}>Stop repeating</Button>
        </div>
      </Card>
    );
  }
  return (
    <Card title="Repeat it">
      <form onSubmit={save} className="grid gap-4">
        <p className="text-soft">On the day, it shows in your To do list. One press then makes a draft with the same lines for you to check and issue.</p>
        <Choice label="How often" name="every" options={turns.map((months) => ({ value: String(months), label: turnNames[months] }))} />
        <Input label="Next one on" name="next_on" type="date" min={today} required />
        <Problem>{problem}</Problem>
        <Button type="submit" look="quiet" small disabled={busy} className="justify-self-start">Repeat</Button>
      </form>
    </Card>
  );
}
