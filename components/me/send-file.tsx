"use client";

import { type FormEvent, useState } from "react";
import { Button, Input, Problem, Select } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import { fileKinds, MAX_FILE } from "@/lib/platform/files/types";

/** Sends the agency a file, such as a passport or a permit. */
export function SendFile({ path }: { path: string }) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  const [sent, setSent] = useState("");
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSent("");
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (file instanceof File && file.size > MAX_FILE) return setProblem("That file is too big. The most is 4 MB.");
    if (!(await send("POST", path, form))) return;
    setSent("Sent. Your agency has been told.");
    setRound(round + 1);
  };
  return (
    <form key={round} onSubmit={add} className="grid gap-4 sm:grid-cols-2">
      <Input label="File" name="file" type="file" required accept=".pdf,.docx,.jpg,.jpeg,.png,.webp" className="sm:col-span-2" />
      <Select label="What it is" name="kind" options={fileKinds} />
      <Input label="Runs out on (optional)" name="expires_on" type="date" />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send it"}</Button><span role="status">{sent}</span></div>
      <Problem>{problem}</Problem>
    </form>
  );
}
