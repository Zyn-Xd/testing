"use client";

import { type FormEvent, useState } from "react";
import { Badge, Button, Problem } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import type { Asked, Marked } from "@/lib/platform/training/rules";

type Result = { marked: Marked[]; right: number; of: number };
/** The questions at the end of a lesson. The page doesn't know the answers: they come back once a try is sent. */
export function Quiz({ path, questions, changedAt }: { path: string; questions: Asked[]; changedAt?: number }) {
  const { send, busy, problem } = useSend();
  const [result, setResult] = useState<Result | null>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setResult(await send<Result>("POST", path, { ticked: questions.flatMap(({ id }) => form.getAll(id)), changed_at: changedAt }));
  };
  return (
    <form onSubmit={submit} onChange={() => setResult(null)} className="grid gap-7">
      {questions.map(({ id, ask, several, answers }, i) => {
        const marked = result?.marked.find((one) => one.id === id);
        return (
          <fieldset key={id} data-keep>
            <legend className="font-semibold wrap-anywhere">{`${i + 1}. ${ask}`}</legend>
            {several === 1 && <p className="text-soft">More than one can be right.</p>}
            <ul className="mt-1">
              {answers.map((answer) => {
                const mine = marked?.answers.find((one) => one.id === answer.id);
                return (
                  <li key={answer.id} className="py-1">
                    <label className="flex min-h-11 items-start gap-3 py-2 wrap-anywhere"><input type={several ? "checkbox" : "radio"} name={id} value={answer.id} className="mt-0.5 size-5 flex-none accent-ink" /><span>{answer.body}</span>{mine?.right && <Badge tone="good">Right answer</Badge>}{mine?.chosen && !mine.right && <Badge tone="warn">Not this one</Badge>}</label>
                    {mine?.why && <p className="pl-8 text-soft wrap-anywhere">{mine.why}</p>}
                  </li>
                );
              })}
            </ul>
            {marked && <p className="mt-2 rounded-[10px] bg-card px-4 py-3 wrap-anywhere"><b className="font-semibold">{marked.right ? "That’s right." : "Not quite."}</b>{marked.why && ` ${marked.why}`}</p>}
          </fieldset>
        );
      })}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3 print:hidden"><Button type="submit" disabled={busy}>{result ? "Send again" : "Send my answers"}</Button><span role="status">{result && `${result.right} of ${result.of} right.${result.right < result.of ? " Change your answers and try again as often as you like." : ""}`}</span></div>
    </form>
  );
}
