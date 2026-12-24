"use client";

import { Button, Problem } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";

/** Says the lesson has been read, then goes on to `then`. */
export function ReadButton({ path, changedAt, then, children }: { path: string; changedAt: number; then: string; children: string }) {
  const { send, busy, problem } = useSend();
  return (
    <div className="grid gap-2">
      <Button className="justify-self-start" disabled={busy} onClick={async () => { if (await send("POST", path, { changed_at: changedAt }, false)) location.assign(then); }}>{children}</Button>
      <Problem>{problem}</Problem>
    </div>
  );
}
