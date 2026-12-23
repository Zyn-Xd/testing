"use client";

import type { ClientStatus } from "@/lib/platform/types";
import { Button, Problem } from "../ui";
import { useSend } from "../use-send";

export function StatusButton({ org, id, status }: { org: string; id: string; status: ClientStatus }) {
  const { send, busy, problem } = useSend();
  const next = status === "active" ? "archived" : "active";
  return (
    <>
      <Button look="quiet" disabled={busy} onClick={() => send("PUT", `${org}/clients/${id}/status`, { status: next })}>{status === "active" ? "Archive" : "Restore"}</Button>
      <Problem>{problem}</Problem>
    </>
  );
}
