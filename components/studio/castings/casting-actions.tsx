"use client";

import { nextStatuses } from "@/lib/platform/castings/rules";
import type { Casting } from "@/lib/platform/castings/types";
import { Button, ButtonLink, Problem } from "../ui";
import { useSend } from "../use-send";

export function CastingActions({ handle, casting, bookable }: { handle: string; casting: Casting; bookable: boolean }) {
  const { send, busy, problem } = useSend();
  const path = `${handle}/castings/${casting.id}`;
  const remove = async () => {
    if (!confirm(`Delete “${casting.title}”? Its people, notes and appointments go too. You can’t get it back.`)) return;
    if (await send("DELETE", path, undefined, false)) location.assign(`/studio/${handle}/castings`);
  };
  const copy = async () => {
    const made = await send<{ id: string }>("POST", `${path}/copy`, {}, false);
    if (made) location.assign(`/studio/${handle}/castings/${made.id}/edit`);
  };
  const book = () => {
    if (confirm("Make a booking enquiry from everyone chosen? This closes the casting for good.")) void send("POST", `${path}/booking`, {});
  };
  return (
    <div className="mb-8 grid gap-3">
      <div className="flex flex-wrap gap-2.5">
        {bookable && <Button small look="red" disabled={busy} onClick={book}>Make a booking</Button>}
        {nextStatuses(casting.status, casting.job_id !== null).map((status) => (
          <Button key={status} small look={status === "open" ? "red" : "quiet"} disabled={busy} onClick={() => void send("PUT", `${path}/status`, { status })}>{status === "closed" ? "Close casting" : casting.status === "closed" ? "Open again" : "Open casting"}</Button>
        ))}
        <ButtonLink small look="quiet" href={`/studio/${path}/edit`}>Edit</ButtonLink>
        <Button small look="quiet" disabled={busy} onClick={copy}>Copy</Button>
        <Button small look="quiet" disabled={busy} onClick={remove}>Delete casting</Button>
      </div>
      <Problem>{problem}</Problem>
    </div>
  );
}
