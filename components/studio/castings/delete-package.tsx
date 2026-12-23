"use client";

import { Button, Problem } from "../ui";
import { useSend } from "../use-send";

export function DeletePackage({ handle, id, title }: { handle: string; id: string; title: string }) {
  const { send, busy, problem } = useSend();
  const remove = async () => {
    if (!confirm(`Delete “${title}”? Its links stop working and the answers go too. You can’t get it back.`)) return;
    if (await send("DELETE", `${handle}/castings/packages/${id}`, undefined, false)) location.assign(`/studio/${handle}/castings/packages`);
  };
  return <><Button small look="quiet" disabled={busy} onClick={remove}>Delete package</Button><Problem>{problem}</Problem></>;
}
