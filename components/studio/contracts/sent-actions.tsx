"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button, Card, Input, Problem, TextButton } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import type { SignerLink, Status } from "@/lib/platform/contracts/types";
import { SignerLinks } from "./signer-links";

/** Makes a copy and opens it. */
export function CopyButton({ handle, id }: { handle: string; id: string }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const copy = async () => {
    const made = await send<{ id: string }>("POST", `${handle}/contracts/documents/${id}/copy`, {}, false);
    if (made) router.push(`/studio/${handle}/contracts/${made.id}`);
  };
  return <><Button look="quiet" disabled={busy} onClick={copy}>Copy as new</Button><Problem>{problem}</Problem></>;
}

export function LinkManager({ handle, id, signers }: { handle: string; id: string; signers: { id: string; name: string; hasLink: boolean }[] }) {
  const { send, busy, problem } = useSend();
  const [made, setMade] = useState<SignerLink[]>([]);
  const path = (signer: string) => `${handle}/contracts/documents/${id}/signers/${signer}/link`;
  const renew = async (signer: { id: string; name: string; hasLink: boolean }) => {
    if (signer.hasLink && !confirm(`Make a new link for ${signer.name}? The link they have now stops working.`)) return;
    const link = await send<SignerLink>("POST", path(signer.id));
    if (link) setMade((old) => [...old.filter((l) => l.id !== link.id), link]);
  };
  const turnOff = async (signer: { id: string; name: string }) => {
    if (!confirm(`Turn off the link for ${signer.name}? They won’t be able to open the contract until you make a new one.`)) return;
    if (await send("DELETE", path(signer.id))) setMade((old) => old.filter((l) => l.id !== signer.id));
  };
  return (
    <Card title="Links">
      <ul className="grid gap-2">
        {signers.map((signer) => (
          <li key={signer.id} className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line pb-2">
            <span className="[overflow-wrap:anywhere]"><b>{signer.name}</b> <span className="text-soft">{signer.hasLink ? "has a link" : "has no link"}</span></span>
            <span><TextButton disabled={busy} aria-label={`New link for ${signer.name}`} onClick={() => renew(signer)}>New link</TextButton>{signer.hasLink && <TextButton disabled={busy} aria-label={`Turn off the link for ${signer.name}`} onClick={() => turnOff(signer)}>Turn off</TextButton>}</span>
          </li>
        ))}
      </ul>
      <Problem>{problem}</Problem>
      {made.length > 0 && <div className="mt-5"><SignerLinks links={made} /></div>}
    </Card>
  );
}

export function ChangeSent({ handle, id, status, signBy, today, fees, canFees }: { handle: string; id: string; status: Status; signBy: string; today: string; fees: boolean; canFees: boolean }) {
  const { send, busy, problem } = useSend();
  const path = `${handle}/contracts/documents/${id}`;
  const extend = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send("POST", `${path}/extend`, { signBy: String(new FormData(event.currentTarget).get("signBy")) });
  };
  const cancel = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (confirm("Cancel this contract? Nobody will be able to sign it, and this can’t be undone.")) void send("POST", `${path}/cancel`, { reason: String(new FormData(event.currentTarget).get("reason")) });
  };
  if (status !== "sent" && !canFees) return null;
  return (
    <Card title="Change">
      <div className="grid gap-6">
        {status === "sent" && (
          <>
            <form onSubmit={extend} className="flex flex-wrap items-end gap-3"><Input key={signBy} label="Last day to sign" name="signBy" type="date" min={today} defaultValue={signBy} required /><Button type="submit" look="quiet" disabled={busy}>Change date</Button></form>
            <form onSubmit={cancel} className="flex flex-wrap items-end gap-3"><Input label="Why it’s cancelled (if you like)" name="reason" maxLength={300} className="flex-1 basis-64" /><Button type="submit" look="quiet" disabled={busy}>Cancel contract</Button></form>
          </>
        )}
        {canFees && <div><p>{fees ? "This contract contains fees, so only owners and managers can see it here." : "Everyone in the workspace can see this contract."}</p><TextButton disabled={busy} onClick={() => send("POST", `${path}/fees`, { fees: fees ? "off" : "on" })}>{fees ? "It doesn’t contain fees" : "It contains fees"}</TextButton></div>}
        <Problem>{problem}</Problem>
      </div>
    </Card>
  );
}
