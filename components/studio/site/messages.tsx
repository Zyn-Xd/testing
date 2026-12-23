"use client";

import { type FormEvent, useState } from "react";
import type { SiteMessage } from "@/lib/platform/site/types";
import { Badge, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "./fields";

type Client = { id: string; name: string; email: string };

function EnquiryForm({ path, message, clients, close }: { path: string; message: SiteMessage; clients: Client[]; close: () => void }) {
  const { send, busy, problem } = useSend();
  const [client, setClient] = useState(clients.find((c) => c.email && c.email.toLowerCase() === message.email)?.id ?? "");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await send("POST", `${path}/enquiry`, { client, ...Object.fromEntries(new FormData(event.currentTarget)) })) close();
  };
  return (
    <form onSubmit={submit} className="grid gap-4 rounded-[20px] bg-card p-5">
      <Input label="Name of the enquiry" name="title" maxLength={120} required defaultValue={`Enquiry from ${message.company || message.name}`.slice(0, 120)} />
      <Pick label="Client" value={client} options={[["", "Add a new client"], ...clients.map((c) => [c.id, c.name] as const)]} onChange={setClient} />
      {!client && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Client’s name" name="name" maxLength={120} required defaultValue={message.company || message.name} />
          <Input label="Client’s email" name="email" type="email" maxLength={200} defaultValue={message.email} />
        </div>
      )}
      {message.day && <p>The date they gave goes on the enquiry.</p>}
      {message.model && <p>{message.model} goes on the enquiry.</p>}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-3"><Button type="submit" look="red" small disabled={busy}>Add the enquiry</Button><TextButton onClick={close}>Cancel</TextButton></div>
    </form>
  );
}

export function MessageCard({ handle, message: m, received, day, clients }: { handle: string; message: SiteMessage; received: string; day: string | null; clients: Client[] }) {
  const { send, busy, problem } = useSend();
  const [turning, setTurning] = useState(false);
  const path = `${handle}/site/messages/${m.id}`;
  return (
    <li className="grid gap-4 rounded-[28px] border-2 border-line p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-3xl break-words">{m.name}</h2>
        <p className="text-soft">{received}</p>
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-1"><a href={`mailto:${m.email}`} className="break-all underline underline-offset-4">{m.email}</a>{m.company && <span>{m.company}</span>}{day && <span>For {day}</span>}{m.model && <span>About <a href={`/studio/${handle}/models/${m.model_id}`} className="font-semibold underline underline-offset-4">{m.model}</a></span>}{m.lang === "fr" && <span>Wrote from the French site</span>}</p>
      <p className="break-words whitespace-pre-line">{m.message}</p>
      {m.turned ? <p><Badge tone="good">Added as an enquiry</Badge></p> : turning && <EnquiryForm path={path} message={m} clients={clients} close={() => setTurning(false)} />}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3">
        {!m.turned && !turning && <Button look="quiet" small onClick={() => setTurning(true)}>Turn into an enquiry</Button>}
        <TextButton disabled={busy} onClick={() => send("PUT", path, { status: m.status === "open" ? "done" : "open" })}>{m.status === "open" ? "Mark as done" : "Move back to open"}</TextButton>
        <TextButton disabled={busy} onClick={() => { if (confirm(`Delete the message from ${m.name}? It can’t be brought back.`)) void send("DELETE", path); }}>Delete</TextButton>
      </div>
    </li>
  );
}
