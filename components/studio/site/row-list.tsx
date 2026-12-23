"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { move } from "@/lib/platform/site/rules";
import { Empty, TextButton } from "../ui";

type Props<T> = {
  rows: T[];
  name: (row: T, index: number) => string;
  /** Used only when rows have an id. Rows without one are told apart by their place. */
  keyOf?: (row: T) => string;
  onChange: (rows: T[]) => void;
  /** Left out when rows can't be removed here. */
  onRemove?: (row: T, index: number) => void;
  removeWord?: string;
  /** While a change is being saved. The move buttons stay on, because switching them off would drop the keyboard's place. */
  busy?: boolean;
  empty: string;
  children?: (row: T, index: number, change: (row: T) => void) => ReactNode;
};

/** A list whose rows move up and down with buttons. The keyboard stays on the row that moved, and screen readers hear its new place. */
export function RowList<T>({ rows, name, keyOf, onChange, onRemove, removeWord = "Remove", busy, empty, children }: Props<T>) {
  const list = useRef<HTMLUListElement>(null);
  const [moved, setMoved] = useState<{ to: number; by: 1 | -1 } | null>(null);
  useEffect(() => {
    if (!moved) return;
    const row = list.current?.children[moved.to];
    const find = (by: number) => row?.querySelector<HTMLButtonElement>(`:scope > div [data-move="${by}"]:not(:disabled)`);
    (find(moved.by) ?? find(-moved.by))?.focus();
  }, [moved]);
  const shift = (index: number, by: 1 | -1) => {
    if (busy) return;
    onChange(move(rows, index, by));
    setMoved({ to: index + by, by });
  };
  if (!rows.length) return <Empty><p>{empty}</p></Empty>;
  return (
    <>
      <p role="status" className="sr-only">{moved && rows[moved.to] ? `${name(rows[moved.to], moved.to)} is now ${moved.to + 1} of ${rows.length}` : ""}</p>
      <ul ref={list} className="grid gap-3">
        {rows.map((row, i) => {
          const label = name(row, i);
          return (
            <li key={keyOf ? keyOf(row) : i} className="rounded-[20px] border-2 border-line p-4">
              <div className="flex flex-wrap items-center gap-x-2">
                <b className="mr-auto break-words">{label}</b>
                <TextButton data-move={-1} aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => shift(i, -1)}>Up</TextButton>
                <TextButton data-move={1} aria-label={`Move ${label} down`} disabled={i === rows.length - 1} onClick={() => shift(i, 1)}>Down</TextButton>
                {onRemove && <TextButton aria-label={`${removeWord} ${label}`} disabled={busy} onClick={() => onRemove(row, i)}>{removeWord}</TextButton>}
              </div>
              {children?.(row, i, (next) => onChange(rows.map((r, n) => (n === i ? next : r))))}
            </li>
          );
        })}
      </ul>
    </>
  );
}
