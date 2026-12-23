"use client";

import { useState } from "react";
import { Button, Problem } from "../ui";
import { useSend } from "../use-send";

/** Uses a client's answers in the casting, so nobody has to copy them over one by one. */
export function ShortlistYeses({ handle, id }: { handle: string; id: string }) {
  const { send, busy, problem } = useSend();
  const [said, setSaid] = useState("");
  const move = async () => {
    if (!confirm("Shortlist everyone the client said yes to? Only people at “Sent to client” move, and nobody with a no as well.")) return;
    const answer = await send<{ moved: number }>("POST", `${handle}/castings/packages/${id}/shortlist`, {});
    if (answer) setSaid(answer.moved ? `${answer.moved} moved to the shortlist.` : "Nobody moved. Check that people with a yes are at “Sent to client” in the casting.");
  };
  return (
    <div className="mt-4 grid justify-items-start gap-2">
      <Button small look="quiet" disabled={busy} onClick={move}>Shortlist the yeses</Button>
      <p role="status" className="empty:hidden">{said}</p>
      <Problem>{problem}</Problem>
    </div>
  );
}
