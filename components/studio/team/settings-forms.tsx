"use client";

import { type FormEvent, useState } from "react";
import { currencyChoices } from "@/lib/platform/team/currencies";
import type { Org } from "@/lib/platform/types";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "../pick";

const values = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
};

export function SettingsForm({ org, timezones }: { org: Org; timezones: string[] }) {
  const { send, busy, problem } = useSend();
  const [saved, setSaved] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => setSaved(Boolean(await send("PUT", `${org.handle}/team/settings`, values(event))));
  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="grid gap-4">
      <Input label="Workspace name" name="name" defaultValue={org.name} maxLength={80} required />
      <Pick label="Currency" name="currency" defaultValue={org.currency} options={currencyChoices} aria-describedby="currency-note" />
      <p id="currency-note" className="text-soft">Changing the currency doesn’t convert amounts you’ve already entered. £100 would become €100.</p>
      <Pick label="Timezone" name="timezone" defaultValue={org.timezone} options={timezones.map((zone) => [zone, zone.replaceAll("_", " ")])} />
      <Problem>{problem}</Problem>
      <div className="flex items-center gap-3"><Button type="submit" look="red" disabled={busy}>Save</Button><span role="status">{saved && "Saved."}</span></div>
    </form>
  );
}

export function AddressForm({ handle }: { handle: string }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const next = values(event).handle.trim().toLowerCase();
    if (!confirm(`Change the address from ${handle} to ${next}? Links to the old address stop working.`)) return;
    const answer = await send<{ handle: string }>("PUT", `${handle}/team/settings/address`, { handle: next }, false);
    if (answer) location.assign(`/studio/${answer.handle}/team/settings`);
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p><b>This breaks links.</b> Bookmarks and any links you’ve shared that use the old address stop working, and someone else can then take it. Tell your team before you change it.</p>
      <Input label="Web address" name="handle" defaultValue={handle} minLength={3} maxLength={30} required autoCapitalize="none" spellCheck={false} />
      <Problem>{problem}</Problem>
      <Button type="submit" disabled={busy} className="justify-self-start">Change address</Button>
    </form>
  );
}

export function DeleteWorkspace({ handle, name }: { handle: string; name: string }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const given = values(event);
    if (!confirm(`Delete ${name} for good? This can’t be undone.`)) return;
    if (await send("DELETE", `${handle}/team/settings`, given, false)) location.assign("/studio");
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p><b>This deletes everything in {name}</b>: models, clients, bookings, money, contracts, its website and its history. Everyone in it loses access. It can’t be undone.</p>
      <Input label={`Type the address, ${handle}, to confirm`} name="handle" required autoComplete="off" autoCapitalize="none" spellCheck={false} />
      <Input label="Your password" name="password" type="password" autoComplete="current-password" required />
      <Problem>{problem}</Problem>
      <Button type="submit" disabled={busy} className="justify-self-start">Delete this workspace</Button>
    </form>
  );
}
