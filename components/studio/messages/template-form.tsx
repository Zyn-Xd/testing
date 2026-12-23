"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { gapsFor, type Subject, subjectNames, subjects, type Template } from "@/lib/platform/messages/words";
import { Pick } from "../bookings/pick";
import { Area, Button, ButtonLink, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

/** Adds or changes a template. */
export function TemplateForm({ handle, template }: { handle: string; template?: Template }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const [about, setAbout] = useState<Subject>(template?.about ?? "job");
  const list = `/studio/${handle}/messages`;
  const path = `${handle}/messages${template ? `/${template.id}` : ""}`;
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await send(template ? "PUT" : "POST", path, Object.fromEntries(new FormData(event.currentTarget)))) router.push(list);
  };
  const remove = async () => {
    if (confirm("Delete this template?") && (await send("DELETE", path, undefined, false))) router.push(list);
  };
  return (
    <form onSubmit={save} className="grid max-w-[720px] gap-5">
      <Input label="Name, for your team" name="name" required maxLength={80} defaultValue={template?.name} />
      <Pick label="What it’s about" name="about" value={about} onChange={(e) => setAbout(e.target.value as Subject)} options={subjects.map((value) => ({ value, name: subjectNames[value] }))} />
      <Input label="Subject" name="subject" required maxLength={200} defaultValue={template?.subject} />
      <Area label="Message" name="body" rows={12} required maxLength={5000} defaultValue={template?.body} />
      <p className="text-soft">These are filled in for you: {gapsFor[about].map((gap, i) => <span key={gap}>{i > 0 && ", "}<code className="text-ink">{`{${gap}}`}</code></span>)}.</p>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-2.5"><Button type="submit" look="red" disabled={busy}>Save</Button><ButtonLink look="quiet" href={list}>Cancel</ButtonLink>{template && <TextButton disabled={busy} onClick={remove}>Delete</TextButton>}</div>
    </form>
  );
}

export function AddStarters({ handle }: { handle: string }) {
  const { send, busy, problem } = useSend();
  return <><Button look="quiet" disabled={busy} onClick={() => void send("POST", `${handle}/messages/starters`)}>Start with our examples</Button><Problem>{problem}</Problem></>;
}
