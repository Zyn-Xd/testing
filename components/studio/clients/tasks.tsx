"use client";

import { type FormEvent, useState } from "react";
import type { Person, Task } from "@/lib/platform/clients/types";
import { dayName } from "@/lib/format";
import { Badge, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { AskFirst } from "./ask-first";
import { typed } from "./form";
import { TextLink } from "./parts";
import { Pick } from "../pick";

type Place = { org: string; canWrite: boolean; people: Person[]; today: string };
const pathOf = (org: string, clientId: string) => `${org}/clients/${clientId}/tasks`;

function TaskForm({ org, people, today, clientId, task, onDone }: Omit<Place, "canWrite"> & { clientId: string; task?: Task; onDone: () => void }) {
  const { send, busy, problem } = useSend();
  const path = pathOf(org, clientId);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    if (await send(task ? "PUT" : "POST", task ? `${path}/${task.id}` : path, typed(event))) onDone();
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Input label="What needs doing" name="title" maxLength={200} defaultValue={task?.title} required autoFocus className="sm:col-span-2" />
      <Input label="Due" name="due_on" type="date" defaultValue={task?.due_on ?? today} required />
      <Pick label="Who" name="assignee_id" defaultValue={task?.assignee_id ?? ""} options={[["", "Nobody yet"], ...people.map(({ id, name }) => [id, name] as const)]} />
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><Button type="submit" small disabled={busy}>{task ? "Save" : "Add follow-up"}</Button><TextButton onClick={onDone}>Cancel</TextButton></div>
      <Problem>{problem}</Problem>
    </form>
  );
}

function TaskRow({ task, showClient, ...place }: Place & { task: Task; showClient?: boolean }) {
  const { org, canWrite, today } = place;
  const { send, busy, problem } = useSend();
  const [editing, setEditing] = useState(false);
  const path = `${pathOf(org, task.client_id)}/${task.id}`;
  const done = task.done_at !== null;
  if (editing) return <TaskForm {...place} clientId={task.client_id} task={task} onDone={() => setEditing(false)} />;
  return (
    <>
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={done} disabled={!canWrite || busy} onChange={() => send("PUT", path, { done: !done })} className="mt-1 size-5 shrink-0 accent-red" />
        <span className={`font-semibold [overflow-wrap:anywhere] ${done ? "text-soft line-through" : ""}`}>{task.title}</span>
      </label>
      <div className="flex flex-wrap items-center gap-x-4 pl-8">
        <span>Due {dayName(task.due_on, "en", "short")}</span>
        {!done && task.due_on < today && <Badge tone="bad">Overdue</Badge>}
        {!done && task.due_on === today && <Badge tone="warn">Today</Badge>}
        <span className="text-soft">{task.assignee ?? "Nobody yet"}</span>
        {showClient && <TextLink href={`/studio/${org}/clients/${task.client_id}`}>{task.client}</TextLink>}
        {canWrite && <span className="flex flex-wrap">{!done && <TextButton aria-label={`Change ${task.title}`} onClick={() => setEditing(true)}>Change</TextButton>}<AskFirst what={task.title} busy={busy} onYes={() => send("DELETE", path)} /></span>}
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

export const TaskList = ({ tasks, showClient, ...place }: Place & { tasks: Task[]; showClient?: boolean }) => (
  <ul className="grid gap-4">{tasks.map((task) => <li key={task.id} className="border-b border-line pb-3"><TaskRow {...place} task={task} showClient={showClient} /></li>)}</ul>
);

export function ClientTasks({ clientId, open, done, ...place }: Place & { clientId: string; open: Task[]; done: Task[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="grid gap-4">
      {open.length ? <TaskList {...place} tasks={open} /> : !adding && <p>Nothing to do.</p>}
      {place.canWrite && (adding ? <TaskForm {...place} clientId={clientId} onDone={() => setAdding(false)} /> : <Button small look="quiet" className="justify-self-start" onClick={() => setAdding(true)}>Add a follow-up</Button>)}
      {done.length > 0 && <details><summary className="min-h-11 content-center font-semibold">Last {done.length} done</summary><TaskList {...place} tasks={done} /></details>}
    </div>
  );
}
