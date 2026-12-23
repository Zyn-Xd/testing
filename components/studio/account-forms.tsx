"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import { Fonts, studioFonts } from "../fonts";
import { Button, Input, Problem } from "./ui";
import { useSend } from "./use-send";

const fields = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
};
const toHandle = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30).replace(/-$/, "");
const open = (handle: string | null) => location.assign(handle ? `/studio/${handle}` : "/studio");

const Frame = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="studio"><Fonts files={studioFonts} /><main className="grid min-h-svh place-items-center bg-red p-5"><div className="w-full max-w-[480px] rounded-[32px] bg-page p-8"><h1 className="mb-5 text-5xl">{title}</h1>{children}</div></main></div>
);

export function EnterForm() {
  const { send, busy, problem } = useSend();
  const [asking, setAsking] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const answer = await send<{ handle: string | null; needsCode?: true }>("POST", "enter", fields(event), false);
    if (answer?.needsCode) setAsking(true);
    else if (answer) open(answer.handle);
  };
  return (
    <Frame title="Sign in">
      <form onSubmit={submit} className="grid gap-4">
        <Input label="Email" name="email" type="email" autoComplete="email" required />
        <Input label="Password" name="password" type="password" autoComplete="current-password" required />
        {asking && (
          <div>
            <Input label="Code from your authenticator app" name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={20} autoFocus required />
            <p className="mt-1.5 text-soft">Lost your phone? Type a recovery code instead.</p>
          </div>
        )}
        <Problem>{problem}</Problem>
        <Button type="submit" look="red" disabled={busy} className="justify-center">Sign in</Button>
        <p><a href="/recover" className="font-semibold underline">Forgot your password?</a></p>
        <p>New here? <a href="/join" className="font-semibold underline">Create an account</a>. Or <a href="/" className="font-semibold underline">see how it works</a>.</p>
      </form>
    </Frame>
  );
}

export function RecoverForm() {
  const { send, busy, problem } = useSend();
  const [done, setDone] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => setDone(Boolean(await send("POST", "recover", fields(event), false)));
  return (
    <Frame title="Choose a new password">
      {done ? (
        <div role="status"><p>Your password is changed, and every device is signed out.</p><p className="mt-4"><a href="/enter" className="font-semibold underline">Sign in</a></p></div>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          <p>You need one of the recovery codes you saved from your account page.</p>
          <Input label="Email" name="email" type="email" autoComplete="email" required />
          <Input label="Recovery code" name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-EFGH-IJKL" maxLength={20} required />
          <Input label="New password (12 characters or more)" name="next" type="password" autoComplete="new-password" minLength={12} maxLength={200} required />
          <Problem>{problem}</Problem>
          <Button type="submit" look="red" disabled={busy} className="justify-center">Change password</Button>
          <p>No codes? If someone else owns your workspace, they can invite you again with another email. <a href="/enter" className="font-semibold underline">Back to sign in</a></p>
        </form>
      )}
    </Frame>
  );
}

/** The workspace's name, address and kind. The address follows the name until someone edits it. */
function WorkspaceFields({ nameField }: { nameField: string }) {
  const [handle, setHandle] = useState("");
  const [edited, setEdited] = useState(false);
  return (
    <>
      <fieldset className="flex flex-wrap gap-x-6">
        <legend className="font-semibold">Who is it for?</legend>
        {[["solo", "Just me"], ["agency", "An agency"]].map(([value, label], i) => <label key={value} className="flex min-h-11 items-center gap-2.5"><input type="radio" name="kind" value={value} defaultChecked={i === 0} className="size-5 accent-red" />{label}</label>)}
      </fieldset>
      <Input label="Workspace name" name={nameField} maxLength={80} required onChange={(e) => { if (!edited) setHandle(toHandle(e.target.value)); }} />
      <Input label="Web address" name="handle" value={handle} minLength={3} maxLength={30} required autoCapitalize="none" spellCheck={false} onChange={(e) => { setEdited(true); setHandle(e.target.value.toLowerCase()); }} />
    </>
  );
}

export function JoinForm() {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const answer = await send<{ handle: string }>("POST", "join", fields(event), false);
    if (answer) open(answer.handle);
  };
  return (
    <Frame title="Create an account">
      <form onSubmit={submit} className="grid gap-4">
        <Input label="Your name" name="name" autoComplete="name" maxLength={80} required />
        <Input label="Email" name="email" type="email" autoComplete="email" required />
        <Input label="Password (12 characters or more)" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} required />
        <WorkspaceFields nameField="workspace" />
        <Problem>{problem}</Problem>
        <Button type="submit" look="red" disabled={busy} className="justify-center">Create account</Button>
        <p>Already have one? <a href="/enter" className="font-semibold underline">Sign in</a></p>
      </form>
    </Frame>
  );
}

export function NewWorkspaceForm() {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const answer = await send<{ handle: string }>("POST", "workspaces", fields(event), false);
    if (answer) open(answer.handle);
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <WorkspaceFields nameField="name" />
      <Problem>{problem}</Problem>
      <Button type="submit" look="red" disabled={busy} className="justify-self-start">Create workspace</Button>
    </form>
  );
}
