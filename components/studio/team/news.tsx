"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Area, Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

export function NewsForm({ handle }: { handle: string }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (await send("POST", `${handle}/team/news`, Object.fromEntries(new FormData(form)))) form.reset();
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p>Everyone in the workspace sees it here and in their notifications. No email is sent.</p>
      <Input label="Title" name="title" maxLength={120} required />
      <Area label="Announcement" name="body" rows={5} maxLength={4000} required />
      <Problem>{problem}</Problem>
      <Button type="submit" look="red" disabled={busy} className="justify-self-start">Post</Button>
    </form>
  );
}

/** Change and delete, for people who run the workspace. */
export function NewsActions({ handle, id, title, body }: { handle: string; id: string; title: string; body: string }) {
  const { send, busy, problem } = useSend();
  const [editing, setEditing] = useState(false);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await send("PUT", `${handle}/team/news/${id}`, Object.fromEntries(new FormData(event.currentTarget)))) setEditing(false);
  };
  const remove = async () => {
    if (confirm(`Delete “${title}” for everyone?`)) await send("DELETE", `${handle}/team/news/${id}`);
  };
  if (editing) {
    return (
      <form onSubmit={save} className="grid gap-4 border-t border-line pt-5">
        <Input label="Title" name="title" maxLength={120} required defaultValue={title} autoFocus />
        <Area label="Announcement" name="body" rows={5} maxLength={4000} required defaultValue={body} />
        <p className="text-soft">Nobody is told again. Post a new one if everyone needs to know.</p>
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap gap-2.5"><Button type="submit" small disabled={busy}>Save</Button><Button look="quiet" small onClick={() => setEditing(false)}>Not now</Button></div>
      </form>
    );
  }
  return (
    <>
      <div className="flex flex-wrap gap-2.5"><Button look="quiet" small disabled={busy} onClick={() => setEditing(true)} aria-label={`Change ${title}`}>Change</Button><Button look="quiet" small disabled={busy} onClick={remove} aria-label={`Delete ${title}`}>Delete</Button></div>
      <Problem>{problem}</Problem>
    </>
  );
}

/** Clears the unread count once the announcements have been on screen. It's a change, so it can't happen while the page loads. */
export function MarkNewsRead({ handle }: { handle: string }) {
  const { send } = useSend();
  useEffect(() => void send("PUT", `${handle}/team/news`), [send, handle]);
  return null;
}
