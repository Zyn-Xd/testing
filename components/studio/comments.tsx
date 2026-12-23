"use client";

import { type FormEvent, useState } from "react";
import type { About } from "@/lib/platform/about";
import type { Talk } from "@/lib/platform/comments";
import { AskButton } from "./models/ask-button";
import { Area, Button, Card, Chip, Problem } from "./ui";
import { useSend } from "./use-send";

type Props = Talk & { handle: string; about: About; record: string; me: string; timezone: string; canWrite: boolean; canManage: boolean };

/** What the team says to each other about a record. Clients and models never see it. */
export function Comments({ handle, about, record, me, timezone, canWrite, canManage, comments, more, people }: Props) {
  const { send, busy, problem } = useSend();
  const [body, setBody] = useState("");
  const [tell, setTell] = useState<string[]>([]);
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!(await send("POST", `${handle}/comments`, { about, record, body, tell }))) return;
    setBody("");
    setTell([]);
  };
  return (
    <Card title="Team comments">
      {comments.length ? (
        <>
          {more && <p className="mb-3 text-sm text-soft">Showing the latest {comments.length}.</p>}
          <ol className="grid gap-4">
            {comments.map((c) => (
              <li key={c.id}>
                <div className="flex flex-wrap items-center gap-x-2"><b className="font-semibold">{c.who ?? "Someone who has left"}</b><span className="text-sm text-soft">{when.format(c.created_at)}</span>
                  {canWrite && (c.user_id === me || canManage) && <span className="ml-auto text-sm"><AskButton question="Delete this comment?" yes="Delete" label={`Delete the comment by ${c.who ?? "someone who has left"}`} disabled={busy} onYes={() => void send("DELETE", `${handle}/comments/${c.id}`)}>Delete</AskButton></span>}
                </div>
                <p className="wrap-anywhere whitespace-pre-wrap">{c.body}</p>
              </li>
            ))}
          </ol>
        </>
      ) : <p className="text-soft">Nobody has said anything yet. Only your team sees this.</p>}
      {canWrite && (
        <form onSubmit={add} className="mt-4 grid gap-3">
          <Area label="Add a comment" value={body} onChange={(e) => setBody(e.target.value)} rows={2} maxLength={2000} required />
          {people.length > 0 && (
            <div role="group" aria-label="Who to tell" className="flex max-h-[150px] flex-wrap items-center gap-1 overflow-y-auto">
              <span className="mr-1 text-sm text-soft">Tell</span>
              {people.map((p) => <Chip key={p.id} on={tell.includes(p.id)} onClick={() => setTell(tell.includes(p.id) ? tell.filter((id) => id !== p.id) : [...tell, p.id])}>{p.name}</Chip>)}
            </div>
          )}
          <Button type="submit" small className="justify-self-start" disabled={busy || !body.trim()}>Add comment</Button>
          <Problem>{problem}</Problem>
        </form>
      )}
    </Card>
  );
}
