"use client";

import { type FormEvent, useState } from "react";
import { emptyRecord, type JobRecord } from "@/lib/types";
import { Button } from "../ui/button";
import { call } from "./api";
import { Area, Input, TextButton } from "./parts";
import { useAdmin } from "./tools";

const MAX_TODO = 30;

/** Private notes about one job: the fee, the call time, things to do. Clients never see these. */
export function JobRecordForm({ id }: { id: number }) {
  const { data, update, say, attempt } = useAdmin();
  const saved = data.records[id] ?? emptyRecord;
  const [record, setRecord] = useState(saved);
  const [task, setTask] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (part: Partial<JobRecord>) => setRecord((now) => ({ ...now, ...part }));
  const changed = JSON.stringify(record) !== JSON.stringify(saved) || Boolean(task.trim());
  const withTask = () => (task.trim() ? [...record.todo, { text: task.trim(), done: false }] : record.todo);

  const addTask = () => {
    change({ todo: withTask() });
    setTask("");
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    void attempt(async () => {
      // A task that was typed but not added yet is saved too.
      const answer = await call<{ record: JobRecord }>("PUT", `bookings/${id}/record`, { ...record, todo: withTask() });
      setRecord(answer.record);
      setTask("");
      update((now) => ({ ...now, records: { ...now.records, [id]: answer.record } }));
      say("Job notes saved.");
    }).finally(() => setBusy(false));
  };
  const full = record.todo.length >= MAX_TODO;

  return (
    <details className="rounded-[20px] border-2 border-line px-5 py-3">
      <summary className="min-h-11 content-center font-semibold">Job notes{changed && <span className="font-normal text-soft"> (not saved yet)</span>}</summary>
      <form onSubmit={save} className="grid gap-4 pt-2 pb-3">
        <p className="text-soft">Only you can see these.</p>
        <div className="grid items-end gap-4 sm:grid-cols-3">
          <Input label="Agreed fee (£)" type="number" min={0} max={1_000_000} step={1} value={record.fee || ""} onChange={(e) => change({ fee: Number(e.target.value) })} />
          <Input label="Call time" type="time" value={record.call} onChange={(e) => change({ call: e.target.value })} />
          <label className="flex min-h-12 items-center gap-3 font-semibold"><input type="checkbox" checked={record.paid} onChange={(e) => change({ paid: e.target.checked })} className="size-5 accent-red" />Paid</label>
        </div>
        <fieldset>
          <legend className="font-semibold">To do</legend>
          <ul>
            {record.todo.map((item, i) => (
              <li key={i} className="flex items-center justify-between gap-3">
                <label className="flex min-h-11 items-center gap-3 [overflow-wrap:anywhere] has-checked:text-soft has-checked:line-through">
                  <input type="checkbox" checked={item.done} onChange={(e) => change({ todo: record.todo.map((t, n) => (n === i ? { ...t, done: e.target.checked } : t)) })} className="size-5 flex-none accent-red" />{item.text}
                </label>
                <TextButton aria-label={`Remove: ${item.text}`} onClick={() => change({ todo: record.todo.filter((_, n) => n !== i) })}>Remove</TextButton>
              </li>
            ))}
          </ul>
          <div className="flex items-end gap-2">
            <Input label="New task" className="grow" maxLength={200} disabled={full} value={task} onChange={(e) => setTask(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTask(); } }} />
            <Button look="quiet" disabled={full || !task.trim()} onClick={addTask}>Add</Button>
          </div>
        </fieldset>
        <Area label="Notes" rows={4} maxLength={4000} value={record.notes} onChange={(e) => change({ notes: e.target.value })} />
        <Button type="submit" look="red" disabled={busy || !changed} className="justify-self-start">Save job notes</Button>
      </form>
    </details>
  );
}
