"use client";

import { useState } from "react";
import { fill, LONG_LINK, mailLink, type Template } from "@/lib/platform/messages/words";
import type { Writing } from "@/lib/platform/messages/writing";
import { Pick } from "../pick";
import { Area, Button, ButtonLink, Input, Problem } from "../ui";
import { useSend } from "../use-send";

type Props = { handle: string; today: string; writing: Writing; templates: Template[]; /** Who can read a message in their own account, as "model:<id>" or "client:<id>". */ inAccount: string[] };

/** Fills a template for one person, then hands it to the reader's own mail app, or sends it to an account here. We send no email. */
export function Writer({ handle, today, writing, templates, inAccount }: Props) {
  const { send, busy, problem } = useSend();
  const [to, setTo] = useState(writing.people[0]?.key ?? "");
  const [chosen, setChosen] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [said, setSaid] = useState("");
  const person = writing.people.find((one) => one.key === to);

  const use = (id: string, key = to) => {
    const template = templates.find((one) => one.id === id);
    const reader = writing.people.find((one) => one.key === key);
    setChosen(id);
    setSaid("");
    if (!template) return;
    const gaps = { ...writing.gaps, ...reader?.gaps };
    setSubject(fill(template.subject, gaps).text);
    setBody(fill(template.body, gaps).text);
  };
  const choosePerson = (key: string) => {
    // Words someone has changed themselves are kept unless they agree to lose them.
    const template = templates.find((one) => one.id === chosen);
    const untouched = !template || body === fill(template.body, { ...writing.gaps, ...person?.gaps }).text;
    setTo(key);
    if (template && (untouched || confirm("Fill the message in again for this person? Your changes to it will go."))) use(chosen, key);
  };
  const left = [...new Set([...fill(subject, {}).empty, ...fill(body, {}).empty])];
  const link = person && mailLink(person.email, subject, body);
  const copy = () => navigator.clipboard.writeText(`${subject}\n\n${body}`).then(() => setSaid("Copied."), () => setSaid("Copying didn’t work. Select the words and copy them yourself."));
  // A contact at a client reads messages in the client's account.
  const account = person && inAccount.find((one) => one === (/^(client|contact):/.test(person.key) ? `client:${writing.client_id}` : person.key));
  const sendThere = async () => {
    const [kind, id] = account!.split(":");
    const made = await send<{ id: string }>("POST", `${handle}/inbox`, { [`${kind}s`]: [id], subject, body, job_id: writing.about === "job" ? writing.id : null }, false);
    if (made) location.assign(`/studio/${handle}/inbox/${made.id}`);
  };
  const note = async () => {
    if (await send("POST", `${handle}/clients/${writing.client_id}/log`, { kind: "email", day: today, summary: `${person ? `To ${person.name}: ` : ""}${subject}\n\n${body}`.slice(0, 4000) })) setSaid("Noted on the client’s page.");
  };
  return (
    <div className="grid max-w-[720px] gap-5">
      {writing.people.length > 0
        ? <Pick label="To" value={to} onChange={(e) => choosePerson(e.target.value)} options={writing.people.map((one) => ({ value: one.key, name: `${one.name}, ${one.who.toLowerCase()} (${one.email})` }))} />
        : <p>Nobody here has an email address yet. You can still write the message and copy it.</p>}
      {person?.minor && <p role="alert" className="rounded-[10px] border border-error p-4 font-semibold text-error">{`${person.name} is under 18. Write to their parent or guardian, or copy them in.`}</p>}
      <Pick label="Template" value={chosen} onChange={(e) => use(e.target.value)} empty="Start from nothing" options={templates.map((one) => ({ value: one.id, name: one.name }))} />
      <Input label="Subject" maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} />
      <Area label="Message" rows={14} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
      {left.length > 0 && <p role="status" className="font-semibold">{`Still to fill in: ${left.join(", ")}`}</p>}
      {link && link.length > LONG_LINK && <p>This is a long message. Some mail apps cut long ones, so copy it instead.</p>}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-2.5">
        {link && <ButtonLink look="red" href={link}>Open in your mail app</ButtonLink>}
        {account && <Button disabled={busy || !subject.trim() || !body.trim()} onClick={sendThere}>Send in their account</Button>}
        <Button look="quiet" icon="copy" onClick={copy}>Copy</Button>
        {writing.client_id && <Button look="quiet" disabled={busy || !body.trim()} onClick={note}>Note it on the client’s page</Button>}
        <span role="status">{said}</span>
      </div>
      <p className="text-soft">{account ? "“Send in their account” puts it in your Inbox and in theirs. Email isn’t sent from here: your mail app does that, from your own address." : "Nothing is sent from here. Your mail app sends it, from your own address."}</p>
    </div>
  );
}
