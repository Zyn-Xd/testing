"use client";

import { type FormEvent, useState } from "react";
import { kindKeys, type LogEntry, logKinds } from "@/lib/platform/clients/types";
import { dayName } from "@/lib/format";
import { Area, Badge, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { AskFirst } from "./ask-first";
import { typed } from "./form";
import { Pick } from "./parts";

type Place = { path: string; canWrite: boolean; today: string };

function EntryForm({ path, today, entry, onDone }: Omit<Place, "canWrite"> & { entry?: LogEntry; onDone: () => void }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    if (await send(entry ? "PUT" : "POST", entry ? `${path}/${entry.id}` : path, typed(event))) onDone();
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Pick label="Kind" name="kind" defaultValue={entry?.kind} options={kindKeys.map((key) => [key, logKinds[key]])} />
      <Input label="Date" name="day" type="date" defaultValue={entry?.day ?? today} required />
      <Area label="What was said" name="summary" rows={4} maxLength={4000} defaultValue={entry?.summary} required className="sm:col-span-2" />
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><Button type="submit" small disabled={busy}>{entry ? "Save" : "Add to the log"}</Button><TextButton onClick={onDone}>Cancel</TextButton></div>
      <Problem>{problem}</Problem>
    </form>
  );
}

function EntryRow({ path, canWrite, today, entry }: Place & { entry: LogEntry }) {
  const { send, busy, problem } = useSend();
  const [editing, setEditing] = useState(false);
  if (editing) return <EntryForm path={path} today={today} entry={entry} onDone={() => setEditing(false)} />;
  const what = `${logKinds[entry.kind].toLowerCase()} on ${dayName(entry.day)}`;
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><Badge>{logKinds[entry.kind]}</Badge><b>{dayName(entry.day, "en", "short")}</b>{entry.by && <span className="text-soft">{entry.by}</span>}</p>
      <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.summary}</p>
      {canWrite && <div className="-ml-2 flex flex-wrap"><TextButton aria-label={`Change the ${what}`} onClick={() => setEditing(true)}>Change</TextButton><AskFirst what={`the ${what}`} busy={busy} onYes={() => send("DELETE", `${path}/${entry.id}`)} /></div>}
      <Problem>{problem}</Problem>
    </>
  );
}

export function Log({ entries, ...place }: Place & { entries: LogEntry[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="grid gap-4">
      {place.canWrite && (adding ? <EntryForm path={place.path} today={place.today} onDone={() => setAdding(false)} /> : <Button small look="quiet" className="justify-self-start" onClick={() => setAdding(true)}>Add a call, email or meeting</Button>)}
      {entries.length ? <ul className="grid gap-4">{entries.map((entry) => <li key={entry.id} className="border-b border-line pb-3"><EntryRow {...place} entry={entry} /></li>)}</ul> : !adding && <p>Nothing here yet.</p>}
    </div>
  );
}
