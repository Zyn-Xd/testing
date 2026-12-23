"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { bookingsCsv } from "@/lib/admin/csv";
import { type Order, orders, search, sorted } from "@/lib/admin/search";
import { dayName, todayInLondon } from "@/lib/format";
import type { Booking, BookingStatus } from "@/lib/types";
import { Button } from "../ui/button";
import { call } from "./api";
import { download } from "./download";
import { JobRecordForm } from "./job-record";
import { Chip, Input, Panel, Select, TextButton } from "./parts";
import { ReplyMenu } from "./reply-menu";
import { useAdmin } from "./tools";

const names: Record<BookingStatus, string> = { new: "New", replied: "Replied", booked: "Booked", declined: "Declined" };
const statuses = Object.keys(names) as BookingStatus[];

export function RequestsTab() {
  const { data } = useAdmin();
  const [show, setShow] = useState<BookingStatus | "all">("all");
  const [words, setWords] = useState("");
  const [order, setOrder] = useState<Order>("Newest first");
  const found = search(data.bookings, data.records, words);
  const only = (status: typeof show) => (status === "all" ? found : found.filter((b) => b.status === status));
  const list = sorted(only(show), order);
  return (
    <Panel title="Requests">
      {data.bookings.length > 0 && (
        <div className="grid items-end gap-3.5 sm:grid-cols-[minmax(0,1fr)_200px_auto]">
          <Input label="Search" type="search" placeholder="Name, company, place or note" value={words} onChange={(e) => setWords(e.target.value)} />
          <Select label="Order" options={orders} value={order} onChange={(e) => setOrder(e.target.value as Order)} />
          <Button look="quiet" disabled={!list.length} onClick={() => download(`requests-${todayInLondon()}.csv`, "text/csv", bookingsCsv(list, data.records))}>Save as spreadsheet</Button>
        </div>
      )}
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {(["all", ...statuses] as const).map((status) => (
          <Chip key={status} on={show === status} onClick={() => setShow(status)}>{status === "all" ? "All" : names[status]} ({only(status).length})</Chip>
        ))}
      </div>
      {list.length ? list.map((booking) => <RequestCard key={booking.id} booking={booking} />) : (
        <p className="max-w-none rounded-[28px] border-2 border-dashed border-line px-6 py-10">{data.bookings.length ? "Nothing here." : "No requests yet. When a client sends the booking form, it appears here."}</p>
      )}
    </Panel>
  );
}

const arrived = (at: number) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function RequestCard({ booking }: { booking: Booking }) {
  const { data, update, say, confirm, attempt } = useAdmin();
  const { id, status, data: request } = booking;
  const day = request.date && dayName(request.date, "en", "short");
  const rows = [
    ["Date", day], ["Place", request.place], ["Length", request.length], ["Budget", request.budget], ["Used in", request.uses], ["Company", request.company],
    ["Email", request.email], ["Pictures they picked", request.pictures], ["Reads the site in", request.lang === "fr" ? "French" : ""],
  ].filter(([, value]) => value);

  const move = (next: BookingStatus) =>
    attempt(async () => {
      const { day: taken } = await call<{ day: string }>("PUT", `bookings/${id}`, { status: next });
      update((now) => ({
        ...now,
        bookings: now.bookings.map((b) => (b.id === id ? { ...b, status: next } : b)),
        days: taken && !now.days.includes(taken) ? [...now.days, taken] : now.days,
      }));
      say(taken ? `Booked. ${dayName(taken)} is now marked as taken.` : `Moved to ${names[next].toLowerCase()}.`);
    });
  const remove = () =>
    attempt(async () => {
      if (!(await confirm(`Delete the request from ${request.name}? You can’t get it back.`))) return;
      await call("DELETE", `bookings/${id}`);
      update((now) => ({ ...now, bookings: now.bookings.filter((b) => b.id !== id) }));
      say("Request deleted.");
    });
  const clash = status !== "booked" && Boolean(request.date) && data.days.includes(request.date);

  return (
    <article className={cn("grid gap-4 rounded-[28px] bg-card p-6", status === "new" && "inset-ring-2 inset-ring-red")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="[overflow-wrap:anywhere]">{request.name}{request.job && `, ${request.job.toLowerCase()}`}</h3>
        <span className="text-soft">{arrived(booking.at)}</span>
      </div>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{request.message}</p>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        {rows.map(([name, value]) => <div key={name}><dt className="text-[15px] text-soft">{name}</dt><dd className="font-semibold [overflow-wrap:anywhere]">{value}</dd></div>)}
      </dl>
      {clash && <p className="font-semibold text-error">This day is already marked as taken.</p>}
      <div role="group" aria-label="Status" className="flex flex-wrap gap-2">{statuses.map((s) => <Chip key={s} on={s === status} onClick={() => move(s)}>{names[s]}</Chip>)}</div>
      <JobRecordForm id={id} />
      <div className="flex flex-wrap items-end gap-2.5"><ReplyMenu booking={booking} /><TextButton onClick={remove}>Delete</TextButton></div>
    </article>
  );
}
