"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { move } from "@/lib/platform/models/rules";
import { Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

export type Arranged = { id: string; name: string; node: ReactNode };
/** A list whose order can be changed with buttons, so it works without a mouse. `what` is one of them, such as "lesson". */
export function Arrange({ path, what, items, canWrite }: { path: string; what: string; items: Arranged[]; canWrite: boolean }) {
  const { send, busy, problem } = useSend();
  const [said, setSaid] = useState("");
  // Shows a new order at once. A fresh list from the server replaces it.
  const [seen, setSeen] = useState(items);
  const [shown, setShown] = useState(items);
  if (seen !== items) {
    setSeen(items);
    setShown(items);
  }
  // The button that was pressed can be switched off at the end of the list, which would strand someone using a keyboard.
  const focusNext = useRef<{ id: string; by: 1 | -1 }>(undefined);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    const { id, by } = focusNext.current;
    focusNext.current = undefined;
    const find = (way: number) => list.current?.querySelector<HTMLButtonElement>(`[data-move="${id}:${way}"]:not(:disabled)`);
    (find(by) ?? find(-by))?.focus();
  }, [shown]);
  const reorder = async (index: number, by: 1 | -1) => {
    if (busy) return;
    const next = move(shown, index, by);
    focusNext.current = { id: shown[index].id, by };
    setShown(next);
    setSaid(`Moved to place ${index + by + 1} of ${next.length}.`);
    if (await send("PUT", path, { ids: next.map(({ id }) => id) })) return;
    setShown(items);
    setSaid("");
  };
  return (
    <>
      <p role="status" className="sr-only">{said}</p>
      <Problem>{problem}</Problem>
      <ol ref={list}>
        {shown.map(({ id, name, node }, i) => (
          <li key={id} className="border-t border-line py-4 first:border-0 first:pt-0 last:pb-0">
            {node}
            {canWrite && shown.length > 1 && (
              <div className="-ml-2 flex flex-wrap">
                <TextButton data-move={`${id}:-1`} aria-label={`Move up: ${what} ${i + 1}, ${name}`} disabled={i === 0} onClick={() => void reorder(i, -1)}>Move up</TextButton>
                <TextButton data-move={`${id}:1`} aria-label={`Move down: ${what} ${i + 1}, ${name}`} disabled={i === shown.length - 1} onClick={() => void reorder(i, 1)}>Move down</TextButton>
              </div>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
