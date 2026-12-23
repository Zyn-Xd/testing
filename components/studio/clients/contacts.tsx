"use client";

import { type FormEvent, useState } from "react";
import type { Contact } from "@/lib/platform/clients/types";
import { Badge, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { AskFirst } from "./ask-first";
import { typed } from "./form";

type Place = { path: string; canWrite: boolean };

function ContactForm({ path, contact, onDone }: { path: string; contact?: Contact; onDone: () => void }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const values = typed(event);
    if (await send(contact ? "PUT" : "POST", contact ? `${path}/${contact.id}` : path, { ...values, main: values.main === "on" })) onDone();
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Input label="Name" name="name" defaultValue={contact?.name} maxLength={120} required autoFocus autoComplete="off" />
      <Input label="Job" name="role" defaultValue={contact?.role} maxLength={120} autoComplete="off" />
      <Input label="Email" name="email" type="email" defaultValue={contact?.email} maxLength={200} autoComplete="off" />
      <Input label="Phone" name="phone" type="tel" defaultValue={contact?.phone} maxLength={40} autoComplete="off" />
      {!contact?.main && <label className="flex min-h-11 items-center gap-2.5 sm:col-span-2"><input type="checkbox" name="main" className="size-5 accent-red" />Main contact</label>}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><Button type="submit" small disabled={busy}>{contact ? "Save" : "Add contact"}</Button><TextButton onClick={onDone}>Cancel</TextButton></div>
      <Problem>{problem}</Problem>
    </form>
  );
}

function ContactRow({ path, canWrite, contact }: Place & { contact: Contact }) {
  const { send, busy, problem } = useSend();
  const [editing, setEditing] = useState(false);
  if (editing) return <ContactForm path={path} contact={contact} onDone={() => setEditing(false)} />;
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="[overflow-wrap:anywhere]">{contact.name}</b>{contact.role && <span className="text-soft">{contact.role}</span>}{contact.main === 1 && <Badge>Main contact</Badge>}</p>
      <p className="flex flex-wrap gap-x-5 [overflow-wrap:anywhere]">
        {contact.email && <a className="inline-flex min-h-11 items-center underline" href={`mailto:${contact.email}`}>{contact.email}</a>}
        {contact.phone && <a className="inline-flex min-h-11 items-center underline" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a>}
      </p>
      {canWrite && <div className="-ml-2 flex flex-wrap"><TextButton aria-label={`Change ${contact.name}`} onClick={() => setEditing(true)}>Change</TextButton><AskFirst what={contact.name} busy={busy} onYes={() => send("DELETE", `${path}/${contact.id}`)} /></div>}
      <Problem>{problem}</Problem>
    </>
  );
}

export function Contacts({ path, canWrite, contacts }: Place & { contacts: Contact[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="grid gap-4">
      {contacts.length ? <ul className="grid gap-4">{contacts.map((contact) => <li key={contact.id} className="border-b border-line pb-3"><ContactRow path={path} canWrite={canWrite} contact={contact} /></li>)}</ul> : !adding && <p>No contacts yet.{canWrite && " Add the people you speak to there."}</p>}
      {canWrite && (adding ? <ContactForm path={path} onDone={() => setAdding(false)} /> : <Button small look="quiet" className="justify-self-start" onClick={() => setAdding(true)}>Add a contact</Button>)}
    </div>
  );
}
