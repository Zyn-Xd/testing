"use client";

import { type FormEvent, useState } from "react";
import type { ClientAccount, ClientInvite } from "@/lib/platform/client-area/accounts";
import { shortDay } from "@/lib/platform/bookings/days";
import { Press } from "../save-form";
import { Badge, Button, Card, Input, Problem } from "../ui";
import { useSend } from "../use-send";

const day = (at: number) => shortDay(new Date(at).toISOString().slice(0, 10));

/** Who at this client can sign in. It shares nothing with the team's own accounts. */
export function ClientAccounts({ path, name, email, canMoney, accounts, invites }: { path: string; name: string; email: string; canMoney: boolean; accounts: ClientAccount[]; invites: ClientInvite[] }) {
  const { send, busy, problem } = useSend();
  const [made, setMade] = useState("");
  const [said, setSaid] = useState("");
  const invite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const answer = await send<{ path: string }>("POST", `${path}/accounts`, Object.fromEntries(new FormData(form)));
    if (!answer) return;
    setSaid("");
    setMade(location.origin + answer.path);
    form.reset();
  };
  const copy = () => navigator.clipboard.writeText(made).then(() => setSaid("Copied."), () => setSaid("Copying didn’t work. Select the link and copy it yourself."));
  return (
    <Card title="Their accounts">
      <div className="grid gap-4">
        <p>People at {name} can sign in to see their options and confirmed bookings, and packages you choose to show them. They never see your notes, what models are paid, or other clients.</p>
        {accounts.length + invites.length > 0 && (
          <ul className="grid gap-3">
            {accounts.map((a) => (
              <li key={a.user_id} className="border-t border-line pt-3 first:border-0 first:pt-0">
                <span className="flex flex-wrap items-center gap-x-3"><b className="font-semibold wrap-anywhere">{a.name}</b><span className="wrap-anywhere">{a.email}</span>{a.money === 1 && <Badge>Sees invoices</Badge>}</span>
                <span className="flex flex-wrap items-center gap-x-3">
                  <span className="text-soft">{a.seen_at ? `Last looked ${day(a.seen_at)}` : "Hasn’t looked yet"}</span>
                  {canMoney && <Press path={`${path}/accounts/${a.user_id}`} method="PUT" body={{ money: a.money === 0 }} about={a.name}>{a.money ? "Hide invoices" : "Show invoices"}</Press>}
                  <Press path={`${path}/accounts/${a.user_id}`} ask={`Close ${a.name}’s account for ${name}? They can’t sign in to it any more.`} about={a.name}>Close</Press>
                </span>
              </li>
            ))}
            {invites.map((i) => <li key={i.id} className="flex flex-wrap items-center gap-x-3 border-t border-line pt-3 first:border-0 first:pt-0"><span className="wrap-anywhere">{i.email}</span><Badge tone="warn">Invited</Badge><span className="text-soft">until {day(i.expires_at)}</span><Press path={`${path}/accounts/invites/${i.id}`} ask={`Cancel the invite for ${i.email}?`} about={i.email}>Cancel</Press></li>)}
          </ul>
        )}
        {made && (
          <div className="grid gap-3 rounded-[10px] bg-card p-4">
            <Input label="The invite link" value={made} readOnly onFocus={(e) => e.currentTarget.select()} />
            <p>Nothing was sent. Copy the link now and send it yourself: it can’t be shown again. It works once, for 14 days, and only for the address you typed.</p>
            <div className="flex items-center gap-3"><Button small icon="copy" onClick={copy}>Copy link</Button><span role="status">{said}</span></div>
          </div>
        )}
        <form onSubmit={invite} className="grid gap-3">
          <Input label="Email" name="email" type="email" required maxLength={200} defaultValue={accounts.length + invites.length ? "" : email} />
          {canMoney && <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="money" className="size-5 flex-none accent-ink" />They can see quotes and invoices</label>}
          <Button type="submit" look="quiet" disabled={busy} className="justify-self-start">Make an invite</Button>
        </form>
        <Problem>{problem}</Problem>
      </div>
    </Card>
  );
}
