"use client";

import { Button, Problem } from "../ui";
import { useSend } from "../use-send";

/** Starts a draft invoice from a booking or an accepted quote, then opens it. */
export function StartButton({ handle, from, id, label, about }: { handle: string; from: "job" | "quote"; id: string; label: string; about: string }) {
  const { send, busy, problem } = useSend();
  const start = async () => {
    const made = await send<{ id: string }>("POST", `${handle}/money/documents`, { [`from_${from}`]: id }, false);
    if (made) location.assign(`/studio/${handle}/money/documents/${made.id}`);
  };
  return <div className="grid gap-1 justify-items-start"><Button look="quiet" small disabled={busy} onClick={start} aria-label={`${label}: ${about}`}>{label}</Button><Problem>{problem}</Problem></div>;
}
