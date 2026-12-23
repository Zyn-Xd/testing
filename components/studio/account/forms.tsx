"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

/** A small form that saves to one part of the account, and says when it has. */
function AccountForm({ path, button, done, children }: { path: string; button: string; done: string; children: ReactNode }) {
  const { send, busy, problem } = useSend();
  const [saved, setSaved] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const ok = Boolean(await send("PUT", path, Object.fromEntries(new FormData(form))));
    setSaved(ok);
    if (ok) form.querySelectorAll<HTMLInputElement>("input[type=password]").forEach((box) => { box.value = ""; });
  };
  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="grid gap-4">
      {children}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={busy}>{button}</Button><span role="status">{saved && done}</span></div>
    </form>
  );
}
const Current = () => <Input label="Current password" name="password" type="password" autoComplete="current-password" required />;

export const NameForm = ({ name }: { name: string }) => (
  <AccountForm path="account" button="Save name" done="Saved."><Input label="Your name" name="name" defaultValue={name} autoComplete="name" maxLength={80} required /></AccountForm>
);
export const EmailForm = ({ email }: { email: string }) => (
  <AccountForm path="account/email" button="Change email" done="Changed.">
    <p>You sign in with this. We don’t send a message to check it, so read it twice.</p>
    <Input label="Email" name="email" type="email" defaultValue={email} autoComplete="email" maxLength={200} required />
    <Current />
  </AccountForm>
);
export const PasswordForm = () => (
  <AccountForm path="account/password" button="Change password" done="Changed. Your other devices are signed out.">
    <p>Changing it signs out all your other devices.</p>
    <Current />
    <Input label="New password (12 characters or more)" name="next" type="password" autoComplete="new-password" minLength={12} maxLength={200} required />
  </AccountForm>
);
