"use client";

import { type FormEvent, useEffect } from "react";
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

export function DeleteNews({ handle, id, title }: { handle: string; id: string; title: string }) {
  const { send, busy, problem } = useSend();
  const remove = async () => {
    if (confirm(`Delete “${title}” for everyone?`)) await send("DELETE", `${handle}/team/news/${id}`);
  };
  return <><Button look="quiet" small disabled={busy} onClick={remove} aria-label={`Delete ${title}`}>Delete</Button><Problem>{problem}</Problem></>;
}

/** Clears the unread count once the announcements have been on screen. It's a change, so it can't happen while the page loads. */
export function MarkNewsRead({ handle }: { handle: string }) {
  const { send } = useSend();
  useEffect(() => void send("PUT", `${handle}/team/news`), [send, handle]);
  return null;
}
