"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import type { Line, Side } from "@/lib/platform/talks/lines";
import { call } from "../../admin/api";
import { Press } from "../save-form";
import { Area, Button, Problem } from "../ui";
import { useSend } from "../use-send";

const EVERY = 20_000;
type Props = { path: string; lines: Line[]; more: boolean; side: Side; me: string; timezone: string; unread: boolean; /** Until when the reader's own messages can be taken back, worked out by the server. */ takeBackFrom: number };

/** One conversation, the same for both sides. It looks for new messages while the page is in view. */
export function Thread({ path, lines, more, side, me, timezone, unread, takeBackFrom }: Props) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const [body, setBody] = useState("");
  const last = lines.at(-1)?.created_at ?? 0;
  useEffect(() => {
    const look = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, EVERY);
    return () => clearInterval(look);
  }, [router]);
  useEffect(() => {
    if (!unread) return;
    // The menu's count comes from the server, so it's asked again once this is noted.
    call("POST", `studio/${path}/seen`, { at: last }).then(() => router.refresh(), () => { /* It only stays marked as new. */ });
  }, [path, last, unread, router]);
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const answer = async (event: FormEvent) => {
    event.preventDefault();
    if (await send("POST", path, { body })) setBody("");
  };
  return (
    <div className="grid gap-5">
      {more && <p className="text-soft">{`Showing the latest ${lines.length} messages.`}</p>}
      <ol className="grid gap-4" aria-label="Messages">
        {lines.map((line) => {
          const ours = line.side === side;
          return (
            <li key={line.id} className={cn("max-w-[min(640px,88%)]", ours && "justify-self-end")}>
              <p className="mb-1 flex flex-wrap items-baseline gap-x-2 text-sm"><b className="font-semibold wrap-anywhere">{line.who}</b><span className="text-soft">{when.format(line.created_at)}</span></p>
              <p className={cn("rounded-[14px] border px-4 py-3 whitespace-pre-wrap wrap-anywhere", ours ? "border-line bg-card" : "border-line bg-field")}>{line.body}</p>
              {ours && line.user_id === me && line.created_at > takeBackFrom && <Press path={`${path}/lines/${line.id}`} ask="Take back this message? They may have read it already." about={line.body.slice(0, 40)} then={lines.length === 1 ? "." : undefined}>Take back</Press>}
            </li>
          );
        })}
      </ol>
      <form onSubmit={answer} className="grid gap-3 border-t border-line pt-5 print:hidden">
        <Area label="Your message" rows={4} maxLength={5000} required value={body} onChange={(e) => setBody(e.target.value)} />
        <Problem>{problem}</Problem>
        <Button type="submit" className="justify-self-start" disabled={busy || !body.trim()}>Send</Button>
      </form>
    </div>
  );
}
