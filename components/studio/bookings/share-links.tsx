"use client";

import { type FormEvent, useState } from "react";
import { shortDay } from "@/lib/platform/bookings/days";
import type { ShareLink } from "@/lib/platform/bookings/types";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

type Props = { path: string; links: ShareLink[]; today: string; suggested: string };

export function ShareLinks({ path, links, today, suggested }: Props) {
  const { send, busy, problem } = useSend();
  const [made, setMade] = useState("");
  const [copied, setCopied] = useState("");
  const make = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const answer = await send<{ path: string }>("POST", `${path}/share`, { until: new FormData(event.currentTarget).get("until") });
    if (!answer) return;
    setCopied("");
    setMade(location.origin + answer.path);
  };
  const copy = () => navigator.clipboard.writeText(made).then(() => setCopied("Copied."), () => setCopied("Copying didn’t work. Select the link and copy it yourself."));
  const cancel = async (link: ShareLink) => {
    if (window.confirm("Cancel this link? Anyone who has it can’t open the call sheet any more.") && (await send("DELETE", `${path}/share/${link.id}`))) setMade("");
  };
  return (
    <div className="grid gap-4">
      <p>Anyone with the link can see the call sheet. It has no fees or private notes.</p>
      {links.length > 0 && (
        <ul>
          {links.map((link, i) => <li key={link.id} className="flex flex-wrap items-center justify-between gap-x-4"><span>Link {i + 1}, works until {shortDay(link.expires_on)}</span><TextButton disabled={busy} aria-label={`Cancel link ${i + 1}`} onClick={() => cancel(link)}>Cancel link</TextButton></li>)}
        </ul>
      )}
      {made && (
        <div className="grid gap-3 rounded-[10px] bg-card p-4">
          <Input label="Your new link" value={made} readOnly onFocus={(e) => e.currentTarget.select()} />
          <p>Nothing was sent. Copy the link now and send it yourself: we don’t keep it, so it can’t be shown again.</p>
          <div className="flex items-center gap-3"><Button small icon="copy" onClick={copy}>Copy link</Button><span role="status">{copied}</span></div>
        </div>
      )}
      <form onSubmit={make} className="flex flex-wrap items-end gap-2.5">
        <Input label="A new link that works until" name="until" type="date" required min={today} defaultValue={suggested} className="max-w-[260px]" />
        <Button type="submit" small look="quiet" disabled={busy}>Make link</Button>
      </form>
      <Problem>{problem}</Problem>
    </div>
  );
}
