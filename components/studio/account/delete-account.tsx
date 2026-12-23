"use client";

import type { FormEvent } from "react";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

type Workspace = { handle: string; name: string };

export function DeleteAccount({ blocking, alone }: { blocking: Workspace[]; alone: Workspace[] }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { password } = Object.fromEntries(new FormData(event.currentTarget));
    if (!confirm(alone.length ? `Delete your account and ${alone.map((w) => w.name).join(", ")}? This can’t be undone.` : "Delete your account? This can’t be undone.")) return;
    if (await send("DELETE", "account", { password, workspaces: alone.map((w) => w.handle) }, false)) location.assign("/");
  };
  if (blocking.length) {
    return (
      <>
        <p>You can’t delete your account yet. You’re the only owner of these workspaces, and other people use them. Hand each one over, or delete it, first.</p>
        <ul className="mt-3">{blocking.map((w) => <li key={w.handle}><a href={`/studio/${w.handle}/team/settings`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{w.name}: settings</a></li>)}</ul>
      </>
    );
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p>You’ll be signed out everywhere and leave every workspace. Lines about you in a shared workspace’s history stay, and may include your name. This can’t be undone.</p>
      {alone.length > 0 && (
        <div className="rounded-[20px] border-2 border-error p-5">
          <p><b>These workspaces are deleted too</b>, with everything in them, because you’re the only person there:</p>
          <ul className="mt-2 list-disc pl-6">{alone.map((w) => <li key={w.handle}><b>{w.name}</b> ({w.handle})</li>)}</ul>
        </div>
      )}
      <Input label="Current password" name="password" type="password" autoComplete="current-password" required />
      <Problem>{problem}</Problem>
      <Button type="submit" disabled={busy} className="justify-self-start">Delete my account</Button>
    </form>
  );
}
