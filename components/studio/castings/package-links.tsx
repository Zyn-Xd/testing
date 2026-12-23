"use client";

import { type FormEvent, useState } from "react";
import type { LinkState } from "@/lib/platform/castings/rules";
import type { PackageLink } from "@/lib/platform/castings/types";
import { Badge, Button, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

type Props = { handle: string; id: string; links: (Pick<PackageLink, "id" | "name" | "opens"> & { state: LinkState; ends: string })[]; canWrite: boolean };
const states = { live: { tone: "good", name: "Working" }, ended: { tone: "warn", name: "Ended" }, cancelled: { tone: "bad", name: "Cancelled" } } as const;

export function PackageLinks({ handle, id, links, canWrite }: Props) {
  const { send, busy, problem } = useSend();
  const [made, setMade] = useState("");
  const [copied, setCopied] = useState("");
  const path = `${handle}/castings/packages/${id}/links`;
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const answer = await send<{ path: string }>("POST", path, { name: fields.get("name"), days: Number(fields.get("days")) });
    if (!answer) return;
    setMade(location.origin + answer.path);
    setCopied("");
    form.reset();
  };
  const copy = async () => {
    const done = await navigator.clipboard.writeText(made).then(() => true, () => false);
    setCopied(done ? "Copied." : "It couldn’t be copied. Select the link and copy it yourself.");
  };
  return (
    <Card title="Private links">
      <p className="text-soft">Anyone with a link can see the package and answer, without an account.</p>
      <ul className="mt-3 divide-y divide-line">
        {links.map((link) => (
          <li key={link.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <span className="mr-auto"><b className="wrap-anywhere">{link.name}</b><span className="block text-soft">Opened {link.opens} {link.opens === 1 ? "time" : "times"}. {link.state === "ended" ? "Ended" : "Ends"} {link.ends}.</span></span>
            <Badge tone={states[link.state].tone}>{states[link.state].name}</Badge>
            {canWrite && link.state === "live" && <TextButton disabled={busy} aria-label={`Cancel the link for ${link.name}`} onClick={() => { if (confirm(`Cancel the link for ${link.name}? It stops working straight away. Their answers are kept.`)) void send("DELETE", `${path}/${link.id}`); }}>Cancel link</TextButton>}
          </li>
        ))}
        {!links.length && <li className="py-2 text-soft">No links yet.</li>}
      </ul>
      {made && (
        <div className="mt-4 grid gap-2 rounded-[20px] bg-card p-4">
          <Input label="The new link" value={made} readOnly onFocus={(e) => e.target.select()} />
          <p>Nothing was sent. Copy this link now and send it yourself: it can’t be shown again.</p>
          <div className="flex flex-wrap items-center gap-3"><Button small onClick={copy}>Copy link</Button><span role="status">{copied}</span></div>
        </div>
      )}
      {canWrite && (
        <form onSubmit={add} className="mt-4 grid gap-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
            <Input label="Who is it for? (only your team sees this)" name="name" maxLength={120} required />
            <Input label="Works for (days)" name="days" type="number" min={1} max={90} defaultValue={14} required />
          </div>
          <Problem>{problem}</Problem>
          <Button type="submit" small look="red" disabled={busy} className="justify-self-start">Make a link</Button>
        </form>
      )}
    </Card>
  );
}
