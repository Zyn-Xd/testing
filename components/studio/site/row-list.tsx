"use client";

import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { move, place } from "@/lib/platform/site/rules";
import { cn } from "@/lib/cn";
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

/** A list whose rows move with buttons, or by dragging their handle with a mouse or finger. The keyboard stays on the row that moved, and screen readers hear its new place. */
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
    setSaid("");
    setMoved({ to: index + by, by });
  };
  // While a row is being dragged: which one, and where it would land.
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const grab = (event: PointerEvent<HTMLSpanElement>, from: number) => {
    if (busy || event.button) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ from, to: from });
  };
  const drags = (event: PointerEvent) => {
    if (!drag || !list.current) return;
    const { clientY: y } = event;
    if (y < 70) scrollBy(0, -14);
    else if (y > innerHeight - 70) scrollBy(0, 14);
    // The row lands past every other row whose middle the pointer has gone beyond.
    const to = [...list.current.children].filter((row, i) => { const { top, height } = row.getBoundingClientRect(); return i !== drag.from && y > top + height / 2; }).length;
    if (to !== drag.to) setDrag({ ...drag, to });
  };
  const drop = () => {
    if (!drag) return;
    setDrag(null);
    if (drag.to !== drag.from) { onChange(place(rows, drag.from, drag.to)); setSaid(`${name(rows[drag.from], drag.from)} is now ${drag.to + 1} of ${rows.length}`); }
  };
  const [said, setSaid] = useState("");
  const mark = (i: number) => (drag && drag.to !== drag.from && drag.to === i ? (drag.to < drag.from ? "shadow-[0_-4px_0_var(--ink)]" : "shadow-[0_4px_0_var(--ink)]") : "");
  if (!rows.length) return <Empty><p>{empty}</p></Empty>;
  return (
    <>
      <p role="status" className="sr-only">{said || (moved && rows[moved.to] ? `${name(rows[moved.to], moved.to)} is now ${moved.to + 1} of ${rows.length}` : "")}</p>
      <ul ref={list} className="grid gap-3">
        {rows.map((row, i) => {
          const label = name(row, i);
          return (
            <li key={keyOf ? keyOf(row) : i} className={cn("rounded-[20px] border-2 border-line bg-field p-4", drag?.from === i && "opacity-45", mark(i))}>
              <div className="flex flex-wrap items-center gap-x-2">
                {/* The buttons beside it do the same for the keyboard and screen readers. */}
                {rows.length > 1 && <span aria-hidden title="Drag to move" data-drag={i} onPointerDown={(e) => grab(e, i)} onPointerMove={drags} onPointerUp={drop} onPointerCancel={() => setDrag(null)} className="-ml-2 grid size-11 flex-none cursor-grab touch-none place-content-center text-soft select-none hover:text-ink active:cursor-grabbing"><svg width="14" height="20" viewBox="0 0 14 20" fill="currentColor"><circle cx="3" cy="4" r="1.7" /><circle cx="11" cy="4" r="1.7" /><circle cx="3" cy="10" r="1.7" /><circle cx="11" cy="10" r="1.7" /><circle cx="3" cy="16" r="1.7" /><circle cx="11" cy="16" r="1.7" /></svg></span>}
                <b className={cn("grow break-words", rows.length > 1 ? "basis-[calc(60%-44px)]" : "basis-[60%]")}>{label}</b>
                <span className="-ml-2 flex">
                <TextButton data-move={-1} aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => shift(i, -1)}>Up</TextButton>
                <TextButton data-move={1} aria-label={`Move ${label} down`} disabled={i === rows.length - 1} onClick={() => shift(i, 1)}>Down</TextButton>
                {onRemove && <TextButton aria-label={`${removeWord} ${label}`} disabled={busy} onClick={() => onRemove(row, i)}>{removeWord}</TextButton>}
                </span>
              </div>
              {children?.(row, i, (next) => onChange(rows.map((r, n) => (n === i ? next : r))))}
            </li>
          );
        })}
      </ul>
    </>
  );
}
