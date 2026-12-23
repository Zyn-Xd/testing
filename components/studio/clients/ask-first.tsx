"use client";

import { useState } from "react";
import { TextButton } from "../ui";

/** A delete button that asks before it does anything. */
export function AskFirst({ what, busy, onYes }: { what: string; busy: boolean; onYes: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <TextButton aria-label={`Delete ${what}`} onClick={() => setAsking(true)}>Delete</TextButton>;
  return (
    <span role="group" aria-label={`Delete ${what}?`} className="inline-flex flex-wrap items-center">
      <span className="px-2">Delete for good?</span>
      <TextButton autoFocus onClick={() => setAsking(false)}>Keep it</TextButton>
      <TextButton disabled={busy} className="text-error" onClick={onYes}>Yes, delete</TextButton>
    </span>
  );
}
