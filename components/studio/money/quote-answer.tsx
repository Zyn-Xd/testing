"use client";

import { useState } from "react";
import { ApiError, call } from "../../admin/api";
import { Button, Input, Problem } from "../ui";

/** Accept or decline, for a client who opened a quote by private link or in their account. */
export function QuoteAnswer({ path, name: known = "" }: { path: string; name?: string }) {
  const [name, setName] = useState(known);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function answer(choice: "accepted" | "declined") {
    if (!name.trim()) return setProblem("Enter your name first.");
    if (!confirm(choice === "accepted" ? "Accept this quote? You can only answer once." : "Decline this quote? You can only answer once.")) return;
    setBusy(true);
    try {
      await call("POST", path, { answer: choice, name });
      location.reload();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-4">
      <Input label="Your name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-3"><Button look="red" disabled={busy} onClick={() => answer("accepted")}>Accept quote</Button><Button look="quiet" disabled={busy} onClick={() => answer("declined")}>Decline</Button></div>
    </div>
  );
}
