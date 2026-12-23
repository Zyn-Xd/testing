"use client";

import { Button, Problem } from "../ui";
import { useSend } from "../use-send";

export function NotDuplicate({ handle, id, name, others }: { handle: string; id: string; name: string; others: string[] }) {
  const { send, busy, problem } = useSend();
  return <><Button look="quiet" small disabled={busy} onClick={() => send("POST", `${handle}/clients/${id}/apart`, { from: others })} aria-label={`${name} is a different client`}>It’s different</Button><Problem>{problem}</Problem></>;
}

export function ShowAllAgain({ handle, count }: { handle: string; count: number }) {
  const { send, busy, problem } = useSend();
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3 text-soft">
      <span>{count === 1 ? "1 pair is hidden because someone said they’re different." : `${count} pairs are hidden because someone said they’re different.`}</span>
      <Button look="quiet" small disabled={busy} onClick={() => send("DELETE", `${handle}/clients/apart`)}>Show them again</Button>
      <Problem>{problem}</Problem>
    </div>
  );
}
