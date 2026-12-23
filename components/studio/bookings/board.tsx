"use client";

import Link from "next/link";
import { type DragEvent, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { datesText } from "@/lib/platform/bookings/days";
import { movesFrom, statuses, statusNames } from "@/lib/platform/bookings/status";
import type { BookingLine } from "@/lib/platform/bookings/types";
import type { Shown } from "@/lib/platform/models/faces";
import type { JobStatus } from "@/lib/platform/types";
import { Faces } from "../face";
import { Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { StatusBadge } from "./status-badge";

/** Bookings in a column for each status. Every card has buttons for its moves, so dragging is only a shortcut. */
export function Board({ handle, bookings, people, canWrite }: { handle: string; bookings: BookingLine[]; people: Record<string, Shown[]>; canWrite: boolean }) {
  const { send, busy, problem, setProblem } = useSend();
  const [said, setSaid] = useState("");
  const [landed, setLanded] = useState("");
  const [dragged, setDragged] = useState<BookingLine | null>(null);
  const [over, setOver] = useState<JobStatus | null>(null);
  const moved = useRef("");
  const board = useRef<HTMLDivElement>(null);

  // The card lands in another column, so put the keyboard back on it once the new columns are here.
  useEffect(() => {
    if (moved.current) board.current?.querySelector<HTMLElement>(`[data-booking="${moved.current}"] a`)?.focus();
    moved.current = "";
  }, [bookings]);

  const allowed = (booking: BookingLine | null, to: JobStatus) => booking !== null && movesFrom(booking.status).some(([next]) => next === to);
  const move = async (booking: BookingLine, to: JobStatus) => {
    if (to === "cancelled" && !window.confirm(`Cancel “${booking.title}”?`)) return;
    moved.current = booking.id;
    if (await send("POST", `${handle}/bookings/${booking.id}/status`, { from: booking.status, to })) {
      setSaid(`${booking.title} moved to ${statusNames[to].toLowerCase()}.`);
      setLanded(booking.id);
    }
    else moved.current = "";
  };
  const drop = (event: DragEvent, to: JobStatus) => {
    event.preventDefault();
    setOver(null);
    if (!dragged || dragged.status === to) return;
    if (allowed(dragged, to)) move(dragged, to);
    else setProblem(`A booking can’t go from ${statusNames[dragged.status].toLowerCase()} to ${statusNames[to].toLowerCase()}.`);
  };

  return (
    <div ref={board}>
      <p role="status" className="sr-only">{said}</p>
      <Problem className="mb-4 font-semibold text-error empty:hidden">{problem}</Problem>
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-5">
        {statuses.map((status) => {
          const cards = bookings.filter((booking) => booking.status === status);
          return (
            <section key={status} aria-label={statusNames[status]} data-over={over === status || undefined} className="rounded-[14px] bg-card p-3 transition-shadow data-over:inset-ring-2 data-over:inset-ring-ink" onDragOver={(event) => { if (canWrite) { event.preventDefault(); setOver(status); } }} onDragLeave={() => setOver(null)} onDrop={(event) => drop(event, status)}>
              <h2 className="px-2 pt-1 pb-3 text-xl">{statusNames[status]} <span className="text-soft">{cards.length}</span></h2>
              {cards.length === 0 && <p className="px-2 pb-3 text-soft">None</p>}
              <ul className="grid gap-2.5">
                {cards.map((booking) => (
                  <li key={booking.id} data-booking={booking.id} draggable={canWrite && !busy} onDragStart={() => setDragged(booking)} onDragEnd={() => { setDragged(null); setOver(null); }} className={cn("rounded-[10px] border border-line bg-field p-3.5 transition-[opacity,border-color] hover:border-soft", booking.id === landed && "arrive", booking.id === dragged?.id && "opacity-50")}>
                    <Link href={`/studio/${handle}/bookings/${booking.id}`} className="font-semibold wrap-anywhere underline-offset-4 hover:underline">{booking.title}</Link>
                    <p className="text-[15px] text-soft">{datesText(booking.starts_on, booking.ends_on)}</p>
                    {booking.client && <p className="text-[15px] wrap-anywhere">{booking.client}</p>}
                    {booking.models && <div className="mt-2 grid gap-1"><Faces people={people[booking.id] ?? []} /><p className="text-[15px] wrap-anywhere">{booking.models}</p></div>}
                    {booking.expired && <p className="mt-1"><StatusBadge status="option" expired /></p>}
                    {canWrite && <div className="mt-1 -ml-2 flex flex-wrap">{movesFrom(booking.status).map(([to, name]) => <TextButton key={to} className="text-[15px]" disabled={busy} aria-label={`${name}: ${booking.title}`} onClick={() => move(booking, to)}>{name}</TextButton>)}</div>}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
