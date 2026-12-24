"use client";

import type { FormEvent } from "react";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "../pick";

export function HandOver({ handle, people }: { handle: string; people: { id: string; name: string }[] }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = people.find((p) => p.id === values.get("person"))?.name;
    if (confirm(`Make ${name} the owner? You’ll become a manager and can’t undo this yourself.`)) await send("POST", `${handle}/team/owner`, Object.fromEntries(values));
  };
  if (!people.length) return <p className="text-soft">There’s nobody to hand it to yet. Invite them first.</p>;
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p>They become an owner and you become a manager.</p>
      <Pick label="New owner" name="person" options={people.map((p) => [p.id, p.name])} />
      <Input label="Your password" name="password" type="password" autoComplete="current-password" required />
      <Problem>{problem}</Problem>
      <Button type="submit" disabled={busy} className="justify-self-start">Hand over</Button>
    </form>
  );
}
