"use client";

import { type FormEvent, useState } from "react";
import { roleNames } from "@/lib/platform/permissions";
import { mayGive, roleNotes, rolesToGive } from "@/lib/platform/team/rules";
import type { Role } from "@/lib/platform/types";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "../pick";

export function InviteForm({ handle, myRole }: { handle: string; myRole: Role }) {
  const { send, busy, problem } = useSend();
  const [made, setMade] = useState<{ email: string; link: string } | null>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email"));
    setMade(null);
    const answer = await send<{ path: string }>("POST", `${handle}/team/invites`, { email, role: values.get("role"), days: Number(values.get("days")) });
    if (!answer) return;
    setMade({ email, link: location.origin + answer.path });
    form.reset();
  };
  return (
    <>
      <form onSubmit={submit} className="grid gap-4">
        <Input label="Their email address" name="email" type="email" maxLength={200} required />
        <fieldset>
          <legend className="font-semibold">Role</legend>
          {rolesToGive(myRole).map((role, i) => (
            <label key={role} className="flex min-h-11 items-start gap-2.5 py-1.5">
              <input type="radio" name="role" value={role} defaultChecked={i === 0} className="mt-1 size-5 flex-none accent-red" />
              <span><b>{roleNames[role]}</b><span className="block text-soft">{roleNotes[role]}</span></span>
            </label>
          ))}
        </fieldset>
        <Pick label="The link works for" name="days" defaultValue="7" options={[["1", "1 day"], ["3", "3 days"], ["7", "7 days"], ["14", "14 days"], ["30", "30 days"]]} />
        <Problem>{problem}</Problem>
        <Button type="submit" look="red" disabled={busy} className="justify-self-start">Make an invite link</Button>
      </form>
      <div role="status">{made && <NewLink {...made} />}</div>
    </>
  );
}

function NewLink({ email, link }: { email: string; link: string }) {
  const [note, setNote] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Copied.");
    } catch {
      setNote("Copying didn’t work. Select the link and copy it yourself.");
    }
  };
  return (
    <div className="mt-5 grid gap-3 rounded-[20px] bg-card p-5">
      <p><b>No email was sent.</b> Copy this link and send it to {email} yourself. It’s only shown once.</p>
      <Input label="Invite link" readOnly value={link} onFocus={(e) => e.target.select()} />
      <div className="flex flex-wrap items-center gap-3"><Button icon="copy" onClick={copy}>Copy link</Button><span role="status">{note}</span></div>
    </div>
  );
}

export type ShownInvite = { id: string; email: string; role: Role; by: string; ends: string };
export function OpenInvites({ handle, myRole, invites }: { handle: string; myRole: Role; invites: ShownInvite[] }) {
  const { send, busy, problem } = useSend();
  const [made, setMade] = useState<{ email: string; link: string } | null>(null);
  const renew = async ({ id, email }: ShownInvite) => {
    if (!confirm(`Make a new link for ${email}? The old one stops working.`)) return;
    const answer = await send<{ path: string }>("POST", `${handle}/team/invites/${id}`);
    if (answer) setMade({ email, link: location.origin + answer.path });
  };
  const cancel = async ({ id, email }: ShownInvite) => {
    if (confirm(`Cancel the invite for ${email}? Its link stops working.`)) await send("DELETE", `${handle}/team/invites/${id}`);
  };
  if (!invites.length) return <p className="text-soft">No open invites. Make a link to add someone.</p>;
  return (
    <>
      <ul className="grid gap-3">
        {invites.map((invite) => (
          <li key={invite.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 first:border-0 first:pt-0">
            <div><b className="[overflow-wrap:anywhere]">{invite.email}</b><p className="text-soft">{roleNames[invite.role]}, from {invite.by}. Ends {invite.ends}.</p></div>
            {mayGive(myRole, invite.role) && (
              <div className="flex gap-2">
                <Button look="quiet" small disabled={busy} onClick={() => renew(invite)} aria-label={`Make a new link for ${invite.email}`}>New link</Button>
                <Button look="quiet" small disabled={busy} onClick={() => cancel(invite)} aria-label={`Cancel the invite for ${invite.email}`}>Cancel</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div role="status">{made && <NewLink key={made.link} {...made} />}</div>
      <Problem>{problem}</Problem>
    </>
  );
}
