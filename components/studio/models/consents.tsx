"use client";

import { type FormEvent, useState } from "react";
import { consentKinds, consentNames } from "@/lib/platform/models/consent-words";
import { Pick } from "../pick";
import { Area, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

export function ConsentForm({ path, today, suggested }: { path: string; today: string; suggested: string }) {
  const { send, busy, problem } = useSend();
  const [round, setRound] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await send("POST", `${path}/consents`, Object.fromEntries(new FormData(event.currentTarget)))) setRound(round + 1);
  }
  return (
    <form key={round} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Pick label="What you’re asking for" name="kind" options={consentKinds.map((kind) => [kind, consentNames[kind]] as const)} />
      <Input label="Who will do it" name="who" required maxLength={160} placeholder="Such as the client’s name" />
      <Area label="What it’s for" name="what" rows={3} required maxLength={1000} placeholder="Such as: showing the autumn coats on a digital copy of you, on the client’s own website only" className="sm:col-span-2" />
      <Input label="What they’ll be paid for it" name="pay" required maxLength={300} placeholder="Such as: £400 for each campaign, or nothing" className="sm:col-span-2" />
      <Input label="From" name="from_on" type="date" required defaultValue={today} />
      <Input label="Until" name="until" type="date" required min={today} defaultValue={suggested} />
      <Problem>{problem}</Problem>
      <Button type="submit" small disabled={busy} className="justify-self-start sm:col-span-2">Put it on their page</Button>
    </form>
  );
}

export function DropConsent({ path, id }: { path: string; id: string }) {
  const { send, busy, problem } = useSend();
  return <><TextButton disabled={busy} onClick={() => { if (confirm("Take this question back? They won’t see it any more.")) void send("DELETE", `${path}/consents/${id}`); }}>Take it back</TextButton><Problem>{problem}</Problem></>;
}
