"use client";

import type { FormEvent } from "react";
import { Button, Card, Input, Problem } from "./ui";
import { useSend } from "./use-send";

const words = {
  models: { goes: "their details, photos, measurements, dates, files, comments and castings, and takes them off bookings and the website", stays: "Issued invoices, payments and advances to them, and signed contracts stay, with their name, because the business has to be able to show those." },
  clients: { goes: "their details, contacts, calls, tasks, files, comments and website messages, and those of any client merged into them", stays: "Their bookings stay, without a client. Issued invoices and signed contracts stay, with their name, because the business has to be able to show those." },
};

/** For an archived record, when someone asks for their data to be erased. */
export function Erase({ handle, kind, id, name }: { handle: string; kind: keyof typeof words; id: string; name: string }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    if (!confirm(`Erase ${name} for good? This can’t be undone.`)) return;
    if (await send("POST", `${handle}/erase`, { kind, id, password }, false)) location.assign(`/studio/${handle}/${kind}`);
  };
  return (
    <Card title="Erase for good" className="mt-5">
      <form onSubmit={submit} className="grid max-w-xl gap-4">
        <p>This deletes {words[kind].goes}. It can’t be undone. {words[kind].stays}</p>
        <Input label="Your password" name="password" type="password" autoComplete="current-password" required />
        <Problem>{problem}</Problem>
        <Button type="submit" disabled={busy} className="justify-self-start">Erase {name}</Button>
      </form>
    </Card>
  );
}
