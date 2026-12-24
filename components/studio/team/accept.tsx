"use client";

import { type FormEvent, useState } from "react";
import { call } from "../../admin/api";
import { Button, Input, Problem } from "../ui";

/** Like useSend, but for people who may not have an account: being signed out is shown here, not sent to the sign-in page, so the link isn't lost. */
function useTry() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const attempt = async <T,>(path: string, body: unknown, then: (answer: T) => void) => {
    setBusy(true);
    setProblem("");
    try {
      then(await call<T>("POST", path, body));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return { attempt, busy, problem };
}
const values = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget));
};
/** Which kind of invite it is: to a team, or to an account of a model's or a client's own. */
type Kind = "team" | "me" | "client";
const enter = ({ handle, model, client }: { handle?: string; model?: string; client?: string }) => location.assign(model ? `/me/${model}` : client ? `/client/${client}` : `/studio/${handle}`);

export function AcceptInvite({ kind = "team", token, email, matches }: { kind?: Kind; token: string; email: string; matches: boolean }) {
  const { attempt, busy, problem } = useTry();
  return (
    <div className="grid gap-4">
      <p className="[overflow-wrap:anywhere]">You’re signed in as <b>{email}</b>.</p>
      {!matches && <p>This invite is for a different email address. Sign out, then use the address it was made for.</p>}
      <Problem>{problem}</Problem>
      {matches
        ? <Button look="red" disabled={busy} className="justify-self-start" onClick={() => attempt(`s/${kind}/${token}`, {}, enter)}>{kind === "team" ? "Join" : "Open my account"}</Button>
        : <Button disabled={busy} className="justify-self-start" onClick={() => attempt("studio/leave", {}, () => location.reload())}>Sign out</Button>}
    </div>
  );
}

export function JoinByInvite({ kind = "team", token }: { kind?: Kind; token: string }) {
  const { attempt, busy, problem } = useTry();
  return (
    <form onSubmit={(event) => attempt(`s/${kind}/${token}/join`, values(event), enter)} className="grid gap-4">
      <p>Use the email address this invite was made for.</p>
      <Input label="Your name" name="name" autoComplete="name" maxLength={80} required />
      <Input label="Email" name="email" type="email" autoComplete="email" required />
      <Input label="Password (12 characters or more)" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} required />
      <Problem>{problem}</Problem>
      <Button type="submit" look="red" disabled={busy} className="justify-self-start">{kind === "team" ? "Create account and join" : "Create my account"}</Button>
    </form>
  );
}

export function SignInFirst() {
  const { attempt, busy, problem } = useTry();
  return (
    <form onSubmit={(event) => attempt("studio/enter", values(event), () => location.reload())} className="grid gap-4">
      <Input label="Email" name="email" type="email" autoComplete="email" required />
      <Input label="Password" name="password" type="password" autoComplete="current-password" required />
      <Problem>{problem}</Problem>
      <Button type="submit" disabled={busy} className="justify-self-start">Sign in</Button>
    </form>
  );
}
