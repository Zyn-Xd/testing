"use client";

import { type FormEvent, useState } from "react";
import type { Account, Invite } from "@/lib/platform/me/accounts";
import { whoNames, whos } from "@/lib/platform/me/who";
import { shortDay } from "@/lib/platform/bookings/days";
import { Press } from "../save-form";
import { Badge, box, Button, Card, Input, Problem } from "../ui";
import { useSend } from "../use-send";

type Props = { path: string; name: string; email: string; minor: boolean; accounts: Account[]; invites: Invite[] };
const day = (at: number) => shortDay(new Date(at).toISOString().slice(0, 10));

/** Who can sign in as this model. It shares nothing with the team's own accounts. */
export function AccountsCard({ path, name, email, minor, accounts, invites }: Props) {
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
    <Card title="Their account">
      <div className="grid gap-4">
        <p>{name} can sign in to see their work, answer jobs and castings, and add days they can’t work. They never see your notes or anyone else’s work.</p>
        {accounts.length + invites.length > 0 && (
          <ul className="grid gap-2">
            {accounts.map((a) => <li key={a.user_id} className="flex flex-wrap items-center gap-x-3"><b className="font-semibold wrap-anywhere">{a.name}</b><span className="wrap-anywhere">{a.email}</span>{a.who === "guardian" && <Badge>Parent or guardian</Badge>}<span className="text-soft">{a.seen_at ? `Last looked ${day(a.seen_at)}` : "Hasn’t looked yet"}</span><Press path={`${path}/accounts/${a.user_id}`} ask={`Close this account? ${a.name} won’t be able to see ${name}’s work any more.`} about={a.email}>Close</Press></li>)}
            {invites.map((i) => <li key={i.id} className="flex flex-wrap items-center gap-x-3"><span className="wrap-anywhere">{i.email}</span><Badge tone="warn">{i.who === "guardian" ? "Parent or guardian invited" : "Invited"}</Badge><span className="text-soft">until {day(i.expires_at)}</span><Press path={`${path}/accounts/invites/${i.id}`} ask="Cancel this invite? Its link will stop working." about={i.email}>Cancel</Press></li>)}
          </ul>
        )}
        {made && (
          <div className="grid gap-3 rounded-[10px] bg-card p-4">
            <Input label="The invite link" value={made} readOnly onFocus={(e) => e.currentTarget.select()} />
            <p>Nothing was sent. Copy the link now and send it yourself: it can’t be shown again. It works once, for 14 days, and only for the address you typed.</p>
            <div className="flex items-center gap-3"><Button small icon="copy" onClick={copy}>Copy link</Button><span role="status">{said}</span></div>
          </div>
        )}
        <form onSubmit={invite} className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <Input label="Email" name="email" type="email" required maxLength={200} defaultValue={minor || accounts.length + invites.length ? "" : email} />
          <label className="block text-sm font-semibold">Who it’s for<select name="who" defaultValue={minor ? "guardian" : "model"} className={`${box} min-h-11 text-base`}>{whos.map((who) => <option key={who} value={who}>{whoNames[who]}</option>)}</select></label>
          <Button type="submit" look="quiet" disabled={busy}>Make an invite</Button>
        </form>
        {minor && <p className="text-soft">{name} is under 18, so invite a parent or guardian first.</p>}
        <Problem>{problem}</Problem>
      </div>
    </Card>
  );
}
