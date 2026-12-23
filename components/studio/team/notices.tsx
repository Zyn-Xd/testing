"use client";

import Link from "next/link";
import { Badge, Button, Problem } from "../ui";
import { useSend } from "../use-send";

export type ShownNotice = { id: string; text: string; path: string; when: string; unread: boolean };
export function Notices({ handle, notices, unread }: { handle: string; notices: ShownNotice[]; unread: number }) {
  const { send, busy, problem } = useSend();
  const read = (id?: string) => send("PUT", `${handle}/team/notices`, { id });
  return (
    <>
      {unread > 0 && <Button look="quiet" disabled={busy} onClick={() => read()} className="mb-5">Mark all as read</Button>}
      <Problem>{problem}</Problem>
      <ul className="grid gap-3">
        {notices.map((notice) => (
          <li key={notice.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[28px] bg-card p-5">
            <div>
              <Link href={`/studio/${handle}/${notice.path}`} onClick={() => { if (notice.unread) void read(notice.id); }} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 [overflow-wrap:anywhere]">{notice.text}</Link>
              <p className="text-soft">{notice.when} {notice.unread && <Badge tone="warn">New</Badge>}</p>
            </div>
            {notice.unread && <Button look="quiet" small disabled={busy} onClick={() => read(notice.id)} aria-label={`Mark as read: ${notice.text}`}>Mark as read</Button>}
          </li>
        ))}
      </ul>
    </>
  );
}
