"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import { readMoney } from "@/lib/platform/money";
import { Button, Problem, TextButton } from "./ui";
import { useSend } from "./use-send";

type Props = {
  path: string; method?: "POST" | "PUT"; button: string; className?: string; children: ReactNode;
  /** Fields to send as whole numbers, as amounts in pence, and as lists of everything ticked. */
  numbers?: string[]; amounts?: string[]; lists?: string[];
  /** Where to go afterwards. `:id` becomes the id of what was made. */
  then?: string;
};

/** A form that sends its fields as they are named. The fields come from the page, so most forms need no code of their own. */
export function SaveForm({ path, method = "POST", button, className = "grid gap-4 sm:grid-cols-2", children, numbers = [], amounts = [], lists = [], then }: Props) {
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(form);
    for (const name of numbers) body[name] = Number(form.get(name));
    for (const name of lists) body[name] = form.getAll(name);
    for (const name of amounts) {
      body[name] = readMoney(String(form.get(name) || "0"));
      if (body[name] === null) return setProblem("An amount can’t be read. Use figures like 250 or 250.00.");
    }
    const made = await send<{ id?: string }>(method, path, body, !then);
    if (!made) return;
    if (then) return location.assign(then.replace(":id", made.id ?? ""));
    setSaved(true);
    if (method === "POST") setRound(round + 1); // A fresh form for the next one.
  }
  return (
    <form key={round} onSubmit={submit} onInput={() => setSaved(false)} className={className}>
      {children}
      <Problem>{problem}</Problem>
      <div className="col-span-full flex flex-wrap items-center gap-3"><Button type="submit" small disabled={busy}>{button}</Button><span role="status">{saved && "Saved."}</span></div>
    </form>
  );
}

/** One press that changes something, after asking when `ask` is given. `about` tells screen readers which one it is. */
export function Press({ path, method = "DELETE", body, ask, about, then, children }: { path: string; method?: "DELETE" | "POST" | "PUT"; body?: unknown; ask?: string; about?: string; then?: string; children: string }) {
  const { send, busy, problem } = useSend();
  const press = async () => {
    if (ask && !confirm(ask)) return;
    const made = await send<{ id?: string }>(method, path, body, !then);
    if (made && then) location.assign(then.replace(":id", made.id ?? ""));
  };
  return <span className="inline-flex flex-wrap items-center print:hidden"><TextButton disabled={busy} aria-label={about && `${children}: ${about}`} onClick={press}>{children}</TextButton>{problem && <span role="alert" className="font-semibold text-error">{problem}</span>}</span>;
}

/** A form that stays folded away until it's wanted. */
export const Fold = ({ title, children }: { title: string; children: ReactNode }) => <details className="print:hidden"><summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{title}</summary><div className="py-3">{children}</div></details>;
