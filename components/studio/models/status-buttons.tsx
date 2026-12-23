"use client";

import type { ModelStatus } from "@/lib/platform/types";
import { Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { AskButton } from "./ask-button";

export function StatusButtons({ path, name, status, bookings }: { path: string; name: string; status: ModelStatus; bookings: number }) {
  const { send, busy, problem } = useSend();
  const change = (to: ModelStatus) => void send("PUT", `${path}/status`, { status: to });
  const booked = bookings ? ` There ${bookings === 1 ? "is 1 confirmed booking" : `are ${bookings} confirmed bookings`} coming up, which will stay as they are.` : "";
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      {status === "active" && <TextButton disabled={busy} onClick={() => change("paused")}>Pause</TextButton>}
      {status === "paused" && <TextButton disabled={busy} onClick={() => change("active")}>Make active</TextButton>}
      {status === "archived"
        ? <TextButton disabled={busy} onClick={() => change("active")}>Restore</TextButton>
        : <AskButton disabled={busy} question={`Archive ${name}? They leave the roster, but nothing is deleted and you can restore them.${booked}`} yes="Archive" onYes={() => change("archived")}>Archive</AskButton>}
      <Problem>{problem}</Problem>
    </div>
  );
}
