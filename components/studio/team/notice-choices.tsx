"use client";

import { type FormEvent, useState } from "react";
import { type NoticeKind, noticeKinds } from "@/lib/platform/team/notice-kinds";
import { Button, Card, Problem } from "../ui";
import { useSend } from "../use-send";

/** What someone wants to be told about. Only their own notifications change. */
export function NoticeChoices({ handle, kinds }: { handle: string; kinds: { kind: NoticeKind; on: boolean }[] }) {
  const { send, busy, problem } = useSend();
  const [saved, setSaved] = useState(false);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaved(Boolean(await send("PUT", `${handle}/team/notices/choices`, { on: new FormData(event.currentTarget).getAll("on") })));
  };
  return (
    <Card title="What you’re told about" className="mt-8">
      <form onSubmit={save} onChange={() => setSaved(false)} className="grid gap-3">
        {kinds.map(({ kind, on }) => (
          <label key={kind} className="flex gap-3 py-1.5">
            <input type="checkbox" name="on" value={kind} defaultChecked={on} className="mt-0.5 size-5 flex-none accent-ink" />
            <span><b className="font-semibold">{noticeKinds[kind].name}</b><span className="block text-soft">{noticeKinds[kind].words}</span></span>
          </label>
        ))}
        <p className="text-soft">Tasks given to you, comments that name you, changes to your role and announcements always arrive.</p>
        <Problem>{problem}</Problem>
        <div className="flex items-center gap-3"><Button type="submit" small disabled={busy}>Save</Button><span role="status">{saved && "Saved."}</span></div>
      </form>
    </Card>
  );
}
