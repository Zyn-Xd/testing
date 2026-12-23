"use client";

import { useRef, useState } from "react";

/** A list being edited in a form. Each row keeps a key, so typing stays in place when a row above goes. */
export function useRows<T extends object>(start: T[]) {
  const next = useRef(start.length);
  const [rows, setRows] = useState(() => start.map((row, key) => ({ ...row, key })));
  const [changed, setChanged] = useState(false);
  const update = (to: (now: (T & { key: number })[]) => (T & { key: number })[]) => {
    setChanged(true);
    setRows(to);
  };
  return {
    rows,
    changed,
    saved: () => setChanged(false),
    add: (row: T) => update((now) => [...now, { ...row, key: next.current++ }]),
    remove: (key: number) => update((now) => now.filter((row) => row.key !== key)),
    change: (key: number, part: Partial<T>) => update((now) => now.map((row) => (row.key === key ? { ...row, ...part } : row))),
  };
}
