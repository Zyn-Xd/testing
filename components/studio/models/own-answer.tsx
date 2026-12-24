"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { call } from "@/components/admin/api";
import type { Reply } from "@/lib/platform/models/answers";
import { Badge, Button, Input, Problem, TextButton } from "../ui";

/** A model's yes or no, on their private page or in their account. `path` is the address their answers go to. They can change it as long as the job is there, unless it is `final`. */
export function OwnAnswer({ path, about, id, what, question, given, final = false }: { path: string; about: "job" | "casting" | "memo" | "consent"; id: string; what: string; question: string; given: Reply | null; final?: boolean }) {
  const router = useRouter();
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { submitter } = event.nativeEvent as SubmitEvent;
    const answer = submitter instanceof HTMLButtonElement ? submitter.value : "";
    const note = new FormData(event.currentTarget).get("note");
    setBusy(true);
    setProblem("");
    try {
      await call("POST", `${path}/answer`, { about, id, answer, note });
      setChanging(false);
      router.refresh();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That didn’t save. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  if (given && !changing)
    return <p className="mt-3 flex flex-wrap items-center gap-x-2"><Badge tone={given.answer === "yes" ? "good" : "bad"}>{given.answer === "yes" ? "You said yes" : "You said no"}</Badge>{given.note && <span className="wrap-anywhere">{given.note}</span>}{!final && <TextButton aria-label={`Change your answer about ${what}`} onClick={() => setChanging(true)}>Change</TextButton>}</p>;
  return (
    <form onSubmit={send} className="mt-3 grid gap-3 rounded-[10px] bg-card p-4">
      <p className="font-semibold">{question}</p>
      <Input label="Note for your agency (optional)" name="note" maxLength={300} defaultValue={given?.note} />
      <div className="flex flex-wrap gap-2"><Button type="submit" small value="yes" disabled={busy}>Yes</Button><Button type="submit" small look="quiet" value="no" disabled={busy}>No</Button></div>
      <Problem>{problem}</Problem>
    </form>
  );
}
