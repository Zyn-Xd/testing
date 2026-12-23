"use client";

import { type FormEvent, useState } from "react";
import { shortDay } from "@/lib/platform/bookings/days";
import type { Task, TaskList } from "@/lib/platform/tasks";
import { Pick } from "./bookings/pick";
import { AskButton } from "./models/ask-button";
import { Badge, Button, Card, Chip, Input, Problem, TextButton } from "./ui";
import { useSend } from "./use-send";

type Props = TaskList & { handle: string; me: string; today: string; canWrite: boolean };

/** The team's own list. Everyone can read it, and people who can change records tick things off. */
export function TeamTasks({ handle, me, today, canWrite, open, done, people }: Props) {
  const { send, busy, problem } = useSend();
  const [mine, setMine] = useState(false);
  const [editing, setEditing] = useState<string | null>(null); // A task's id, or "new".
  const path = `${handle}/tasks`;
  const shown = mine ? open.filter((task) => task.for_user === me) : open;
  const save = async (event: FormEvent<HTMLFormElement>, id?: string) => {
    event.preventDefault();
    if (await send(id ? "PUT" : "POST", id ? `${path}/${id}` : path, Object.fromEntries(new FormData(event.currentTarget)))) setEditing(null);
  };
  const form = (task?: Task) => (
    <form onSubmit={(event) => save(event, task?.id)} className="grid gap-3 rounded-[10px] bg-card p-4 sm:grid-cols-2">
      <Input label="What needs doing" name="title" maxLength={200} defaultValue={task?.title} required autoFocus className="sm:col-span-2" />
      <Pick label="Who for" name="for_user" options={people.map((p) => ({ value: p.id, name: p.id === me ? `${p.name} (you)` : p.name }))} empty="Anyone" defaultValue={task?.for_user ?? ""} />
      <Input label="Due (optional)" name="due_on" type="date" defaultValue={task?.due_on ?? ""} />
      <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" small disabled={busy}>{task ? "Save" : "Add task"}</Button><Button small look="quiet" onClick={() => setEditing(null)}>Cancel</Button></div>
    </form>
  );
  return (
    <Card title="Team tasks" className="mb-4">
      {open.length > 0 && <div role="group" aria-label="Whose tasks" className="mb-2 flex gap-1"><Chip on={!mine} onClick={() => setMine(false)}>Everyone’s</Chip><Chip on={mine} onClick={() => setMine(true)}>Mine</Chip></div>}
      {shown.length ? (
        <ul>
          {shown.map((task) => (
            <li key={task.id} className="border-t border-line py-1.5 first:border-0">
              {editing === task.id ? form(task) : (
                <div className="flex flex-wrap items-center gap-x-3">
                  <label className="flex min-h-11 min-w-0 flex-1 basis-[240px] items-center gap-3"><input type="checkbox" checked={false} disabled={busy || !canWrite} onChange={() => void send("PUT", `${path}/${task.id}`, { done: true })} className="size-5 flex-none accent-(--ink)" /><span className="font-semibold wrap-anywhere">{task.title}</span></label>
                  <span className="text-sm text-soft">{task.who ?? "Anyone"}</span>
                  {task.due_on && <Badge tone={task.due_on < today ? "bad" : task.due_on === today ? "warn" : "plain"}>{task.due_on === today ? "Today" : shortDay(task.due_on)}</Badge>}
                  {canWrite && <><TextButton aria-label={`Change ${task.title}`} onClick={() => setEditing(task.id)}>Change</TextButton><AskButton question={`Delete “${task.title}”?`} yes="Delete" label={`Delete ${task.title}`} disabled={busy} onYes={() => void send("DELETE", `${path}/${task.id}`)}>Delete</AskButton></>}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="text-soft">{open.length ? "Nothing here is yours." : "No tasks. Add one for yourself or someone on your team."}</p>}
      {canWrite && <div className="mt-3">{editing === "new" ? form() : <Button small look="quiet" onClick={() => setEditing("new")}>Add a task</Button>}</div>}
      {done.length > 0 && (
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Done lately</summary>
          <ul>{done.map((task) => <li key={task.id} className="flex flex-wrap items-center gap-x-3"><span className="wrap-anywhere text-soft line-through">{task.title}</span>{canWrite && <TextButton disabled={busy} aria-label={`Put back ${task.title}`} onClick={() => void send("PUT", `${path}/${task.id}`, { done: false })}>Put back</TextButton>}</li>)}</ul>
        </details>
      )}
      <Problem>{problem}</Problem>
    </Card>
  );
}
