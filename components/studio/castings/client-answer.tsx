"use client";

import { useState } from "react";
import { call } from "@/components/admin/api";
import { answerNames, answers } from "@/lib/platform/castings/rules";
import type { Answer, SharedPackage } from "@/lib/platform/castings/types";
import { Area, Button, Chip, Problem } from "../ui";

/** One model on the client's page. Yes, maybe or no saves straight away; pressing it again takes it back. */
export function ClientAnswer({ token, model }: { token: string; model: Pick<SharedPackage["models"][number], "id" | "name" | "answer" | "comment"> }) {
  const [answer, setAnswer] = useState(model.answer);
  const [comment, setComment] = useState(model.comment);
  const [saved, setSaved] = useState(model.comment);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const save = async (next: Answer | null) => {
    setBusy(true);
    setMessage("");
    setProblem("");
    try {
      await call("PUT", `s/castings/${token}`, { model_id: model.id, answer: next, comment });
      setAnswer(next);
      setSaved(comment);
      setMessage("Saved.");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 grid gap-4">
      <div role="group" aria-label={`Your answer about ${model.name}`} className="flex flex-wrap gap-2">
        {answers.map((one) => <Chip key={one} on={answer === one} disabled={busy} onClick={() => void save(answer === one ? null : one)}>{answerNames[one]}</Chip>)}
      </div>
      <Area label={`Comment about ${model.name}`} value={comment} onChange={(e) => { setComment(e.target.value); setMessage(""); }} rows={2} maxLength={1000} />
      <div className="flex flex-wrap items-center gap-3">
        <Button small look="quiet" disabled={busy || comment.trim() === saved.trim()} onClick={() => void save(answer)}>Save comment</Button>
        <span role="status" className="text-soft">{message}</span>
      </div>
      <Problem>{problem}</Problem>
    </div>
  );
}
