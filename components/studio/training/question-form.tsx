"use client";

import { type FormEvent, useState } from "react";
import { MOST, type Question } from "@/lib/platform/training/rules";
import { Area, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

type Row = { key: number; body: string; right: boolean; why: string };
const empty = (key: number): Row => ({ key, body: "", right: false, why: "" });

/** Writes a new question, or changes one. */
export function QuestionForm({ path, question }: { path: string; question?: Question }) {
  const { send, busy, problem } = useSend();
  const start = (): Row[] => question?.answers.map(({ body, is_right, why }, key) => ({ key, body, right: is_right === 1, why })) ?? [empty(0), empty(1), empty(2)];
  const [rows, setRows] = useState(start);
  const [several, setSeveral] = useState(question?.several === 1);
  const [round, setRound] = useState(0);
  const [said, setSaid] = useState("");
  const change = (key: number, part: Partial<Row>) => {
    setSaid("");
    // With one right answer, marking another moves the mark.
    setRows(rows.map((row) => (row.key === key ? { ...row, ...part } : !several && part.right ? { ...row, right: false } : row)));
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaid("");
    const form = new FormData(event.currentTarget);
    if (!(await send(question ? "PUT" : "POST", path, { ask: form.get("ask"), why: form.get("why"), several, answers: rows.map(({ body, right, why }) => ({ body, right, why })) }))) return;
    setSaid(question ? "Saved." : "Added.");
    if (question) return;
    setRound(round + 1);
    setRows([empty(0), empty(1), empty(2)]);
    setSeveral(false);
  };
  return (
    <form key={round} onSubmit={submit} className="grid gap-4">
      <Input label="Question" name="ask" required maxLength={400} defaultValue={question?.ask} onChange={() => setSaid("")} />
      <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" checked={several} onChange={(event) => { setSeveral(event.target.checked); setSaid(""); }} className="size-5 flex-none accent-ink" />More than one answer can be right</label>
      <fieldset>
        <legend className="text-sm font-semibold">Answers</legend>
        <ul className="mt-1 grid gap-3">
          {rows.map((row, i) => (
            <li key={row.key} className="grid gap-3 rounded-[10px] border border-line p-3 sm:grid-cols-2">
              <Input label={`Answer ${i + 1}`} value={row.body} maxLength={300} onChange={(event) => change(row.key, { body: event.target.value })} />
              <Input label="Why it is or isn’t right (optional)" value={row.why} maxLength={500} onChange={(event) => change(row.key, { why: event.target.value })} />
              <div className="col-span-full flex flex-wrap items-center gap-x-4">
                <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" checked={row.right} aria-label={`Answer ${i + 1} is right`} onChange={(event) => change(row.key, { right: event.target.checked })} className="size-5 flex-none accent-ink" />This is right</label>
                {rows.length > 2 && <TextButton aria-label={`Take out answer ${i + 1}`} onClick={() => setRows(rows.filter(({ key }) => key !== row.key))}>Take out</TextButton>}
              </div>
            </li>
          ))}
        </ul>
        {rows.length < MOST.answers && <TextButton onClick={() => setRows([...rows, empty(Math.max(...rows.map(({ key }) => key)) + 1)])}>Add another answer</TextButton>}
      </fieldset>
      <Area label="Explanation, shown after they answer" name="why" required rows={3} maxLength={1000} defaultValue={question?.why} onChange={() => setSaid("")} />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" small disabled={busy}>{question ? "Save question" : "Add question"}</Button><span role="status">{said}</span></div>
    </form>
  );
}
