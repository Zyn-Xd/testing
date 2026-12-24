"use client";

import { type FormEvent, useState } from "react";
import type { About } from "@/lib/platform/about";
import { shortDay } from "@/lib/platform/bookings/days";
import { fileKinds, MAX_FILE, sizeText, type StoredFile } from "@/lib/platform/files/types";
import { AskButton } from "./models/ask-button";
import { Badge, Button, Card, Input, Problem, Select, TextButton } from "./ui";
import { useSend } from "./use-send";

type Props = { handle: string; about: About; record: string; files: StoredFile[]; today: string; canMoney: boolean };

/** Private files kept with a model, client or booking. */
export function Files({ handle, about, record, files, today, canMoney }: Props) {
  const { send, busy, problem, setProblem } = useSend();
  const [adding, setAdding] = useState(false);
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (file instanceof File && file.size > MAX_FILE) return setProblem("That file is too big. The most is 4 MB.");
    form.set("about", about);
    form.set("record", record);
    if (await send("POST", `${handle}/files`, form)) setAdding(false);
  };
  return (
    <Card title="Files">
      {files.length > 0 ? (
        <ul>
          {files.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center justify-between gap-x-3 border-t border-line py-2 first:border-0">
              <span className="min-w-0 flex-1 basis-[220px]">
                <a href={`/api/studio/${handle}/files/${file.id}`} download className="font-semibold wrap-anywhere underline underline-offset-4">{file.name}</a>
                <span className="block text-sm text-soft">{[file.kind, sizeText(file.size), file.by && `added by ${file.by}`].filter(Boolean).join(", ")}</span>
              </span>
              {file.money === 1 && <Badge>Money</Badge>}
              {file.by_model === 1 ? <Badge>From the model</Badge> : file.shared === 1 && <Badge tone="good">They can see it</Badge>}
              {file.expires_on && <Badge tone={file.expires_on < today ? "bad" : "plain"}>{file.expires_on < today ? "Ran out" : "Until"} {shortDay(file.expires_on)}</Badge>}
              {about === "model" && file.by_model === 0 && <TextButton disabled={busy} aria-label={`${file.shared ? "Stop showing" : "Show"} them ${file.name}`} onClick={() => void send("PUT", `${handle}/files/${file.id}`, { shared: file.shared === 0 })}>{file.shared ? "Stop showing them" : "Show them"}</TextButton>}
              <AskButton question={`Delete ${file.name}? It can’t be brought back.`} yes="Delete" label={`Delete ${file.name}`} disabled={busy} onYes={() => void send("DELETE", `${handle}/files/${file.id}`)}>Delete</AskButton>
            </li>
          ))}
        </ul>
      ) : <p className="text-soft">Keep IDs, permits, releases and receipts here. Only people who can change records see them.</p>}
      {adding ? (
        <form onSubmit={add} className="mt-4 grid gap-4 rounded-[10px] bg-card p-4 sm:grid-cols-2">
          <Input label="File" name="file" type="file" required accept=".pdf,.docx,.jpg,.jpeg,.png,.webp" className="sm:col-span-2" />
          <Select label="Kind" name="kind" options={fileKinds} />
          <Input label="Runs out on (optional)" name="expires_on" type="date" />
          {canMoney && <label className="flex min-h-11 items-center gap-2.5 sm:col-span-2"><input type="checkbox" name="money" className="size-5 accent-(--ink)" />Only for people who can see money</label>}
          <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" small disabled={busy}>{busy ? "Adding…" : "Add file"}</Button><Button small look="quiet" onClick={() => setAdding(false)}>Cancel</Button></div>
        </form>
      ) : <Button small look="quiet" className="mt-3" onClick={() => setAdding(true)}>Add a file</Button>}
      <Problem>{problem}</Problem>
    </Card>
  );
}
