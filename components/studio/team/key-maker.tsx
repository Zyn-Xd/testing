"use client";

import { type FormEvent, useState } from "react";
import type { Named } from "../pick";
import { Ticks } from "../ticks";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

/** Makes a key and shows it this once. */
export function KeyMaker({ path, parts, today, suggested }: { path: string; parts: Named[]; today: string; suggested: string }) {
  const { send, busy, problem } = useSend();
  const [made, setMade] = useState("");
  const [copied, setCopied] = useState("");
  const [round, setRound] = useState(0);
  const make = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const answer = await send<{ key: string }>("POST", path, { name: form.get("name"), until: form.get("until"), scopes: form.getAll("scopes") });
    if (!answer) return;
    setCopied("");
    setMade(answer.key);
    setRound(round + 1);
  };
  const copy = () => navigator.clipboard.writeText(made).then(() => setCopied("Copied."), () => setCopied("Copying didn’t work. Select the key and copy it yourself."));
  return (
    <div className="grid gap-4">
      {made && (
        <div className="grid gap-3 rounded-[10px] bg-card p-4">
          <Input label="Your new key" value={made} readOnly onFocus={(e) => e.currentTarget.select()} />
          <p>Copy it now and put it in the program it’s for. We don’t keep it, so it can’t be shown again. Treat it like a password.</p>
          <div className="flex flex-wrap items-center gap-3"><Button small icon="copy" onClick={copy}>Copy key</Button><Button small look="quiet" onClick={() => setMade("")}>I’ve saved it</Button><span role="status">{copied}</span></div>
        </div>
      )}
      <form key={round} onSubmit={make} className="grid gap-4 sm:grid-cols-2">
        <Input label="What it’s for" name="name" required maxLength={60} placeholder="Our accounts program" />
        <Input label="Works until" name="until" type="date" required min={today} defaultValue={suggested} />
        <Ticks legend="What it can read" name="scopes" options={parts} none="" />
        <Problem>{problem}</Problem>
        <div className="col-span-full"><Button type="submit" small disabled={busy}>Make a key</Button></div>
      </form>
    </div>
  );
}
