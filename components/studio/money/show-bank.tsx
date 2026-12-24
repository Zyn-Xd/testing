"use client";

import { useState } from "react";
import { type Bank, spaced } from "@/lib/platform/money/bank-rules";
import { Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

/** The full numbers, only after asking for them. They're gone again when the page is left. */
export function ShowBank({ path, name }: { path: string; name: string }) {
  const { send, busy, problem } = useSend();
  const [bank, setBank] = useState<Bank | null>(null);
  const show = async () => setBank(bank ? null : await send<Bank>("POST", `${path}/show`, {}, false));
  return (
    <div>
      <TextButton disabled={busy} aria-expanded={Boolean(bank)} aria-label={`${bank ? "Hide" : "Show"} the bank details of ${name}`} onClick={show}>{bank ? "Hide" : "Show"}</TextButton>
      <Problem>{problem}</Problem>
      {bank && <dl className="mb-2 grid gap-1 rounded-[10px] bg-card p-4">{spaced(bank).map(([what, value]) => <div key={what} className="flex flex-wrap gap-x-3"><dt className="text-soft">{what}</dt><dd className="font-semibold tabular-nums wrap-anywhere">{value}</dd></div>)}</dl>}
    </div>
  );
}
