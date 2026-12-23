"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { ApiError, call } from "@/components/admin/api";
import { Area, Button, Input, Problem, TextButton } from "@/components/studio/ui";
import { Tick } from "./parts";

/** Tells the sender the page was opened. Links are often fetched by mail and chat apps, so loading the page alone doesn't count. */
export function NoteOpened({ token }: { token: string }) {
  useEffect(() => { call("POST", `s/contracts/${token}`, { action: "open" }).catch(() => { /* Reading works without it. */ }); }, [token]);
  return null;
}

export function SigningForm({ token, fingerprint, canSign }: { token: string; fingerprint: string; canSign: boolean }) {
  const router = useRouter();
  const [declining, setDeclining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const answer = async (body: Record<string, unknown>) => {
    setBusy(true);
    setProblem("");
    try {
      await call("POST", `s/contracts/${token}`, { ...body, fingerprint });
      router.refresh();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (declining) {
      if (confirm("Decline this contract? Nobody will be able to sign it after this.")) void answer({ action: "decline", reason: form.get("reason") });
    } else void answer({ action: "sign", name: form.get("name"), agree: form.get("agree") === "on" });
  };
  if (!canSign && !declining) return <TextButton onClick={() => setDeclining(true)}>I don’t want to sign this</TextButton>;
  return (
    <form onSubmit={submit} className="grid max-w-[560px] gap-4">
      {declining ? (
        <Area key="reason" label="Why don’t you want to sign? The sender will see this." name="reason" rows={3} maxLength={500} required autoFocus />
      ) : (
        <>
          <Input label="Type your full name" name="name" autoComplete="name" minLength={2} maxLength={120} required />
          <Tick name="agree" required>I have read this contract and I agree to it. Typing my name is my signature.</Tick>
        </>
      )}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" look="red" disabled={busy}>{declining ? "Decline" : "Sign"}</Button>
        <TextButton onClick={() => { setDeclining(!declining); setProblem(""); }}>{declining ? "Go back" : "I don’t want to sign this"}</TextButton>
      </div>
    </form>
  );
}
