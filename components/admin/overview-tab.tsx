"use client";

import { type ReactNode, useMemo } from "react";
import { jobsCalendar } from "@/lib/admin/calendar";
import { overview } from "@/lib/admin/overview";
import { dayName, todayInLondon } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { Button } from "../ui/button";
import { download } from "./download";
import { Panel, TextButton } from "./parts";
import { useAdmin } from "./tools";

const pounds = (value: number) => `£${value.toLocaleString("en-GB")}`;
const SHOWN = 5;

export function OverviewTab({ onOpenRequests }: { onOpenRequests: () => void }) {
  const { data } = useAdmin();
  const { bookings, records } = data;
  const today = todayInLondon();
  const facts = useMemo(() => overview(bookings, records, today), [bookings, records, today]);
  const figures = [
    ["Waiting for a reply", facts.waiting.length],
    ["Requests in the last 30 days", facts.recent],
    ["Requests that became jobs", facts.bookedShare === null ? "–" : `${facts.bookedShare}%`],
    ["Agreed fees", pounds(facts.agreed)],
    ["Paid so far", pounds(facts.paid)],
  ];
  const jobLine = (b: Booking) => [dayName(b.data.date, "en", "short"), records[b.id]?.call, b.data.place].filter(Boolean).join(", ");

  return (
    <Panel title="Overview">
      <dl className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
        {figures.map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse justify-end gap-2 rounded-[28px] bg-card p-5">
            <dt className="text-soft">{name}</dt>
            <dd className="font-display text-[44px] leading-none font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <JobList title="Coming up" empty="No booked jobs ahead." list={facts.upcoming} line={jobLine}>
          {facts.upcoming.length > 0 && <Button small look="quiet" icon="calendar" onClick={() => download("jobs.ics", "text/calendar", jobsCalendar(bookings, records))}>Add to my calendar</Button>}
        </JobList>
        <JobList title="Waiting for a reply" empty="You’ve answered everyone." list={facts.waiting} line={(b) => `Sent ${dayName(new Date(b.at).toISOString().slice(0, 10), "en", "short")}`}>
          {facts.waiting.length > 0 && <TextButton onClick={onOpenRequests}>Open requests</TextButton>}
        </JobList>
        {facts.unpaid.length > 0 && <JobList title="Not paid yet" empty="" list={facts.unpaid} line={(b) => `${pounds(records[b.id].fee)}, ${dayName(b.data.date, "en", "short")}`} />}
        {facts.kinds.length > 0 && (
          <section className="rounded-[28px] border-2 border-line p-6">
            <h3>What people ask for</h3>
            <ul className="mt-3">{facts.kinds.map(({ job, count }) => <li key={job} className="flex justify-between gap-4 border-b border-line py-2.5 last:border-0"><span>{job}</span><b>{count}</b></li>)}</ul>
          </section>
        )}
      </div>
    </Panel>
  );
}

function JobList({ title, empty, list, line, children }: { title: string; empty: string; list: Booking[]; line: (booking: Booking) => string; children?: ReactNode }) {
  return (
    <section className="rounded-[28px] border-2 border-line p-6">
      <h3>{title}</h3>
      {list.length ? (
        <ul className="my-3">
          {list.slice(0, SHOWN).map((b) => (
            <li key={b.id} className="border-b border-line py-2.5 last:border-0">
              <b className="[overflow-wrap:anywhere]">{b.data.company || b.data.name}{b.data.job && `, ${b.data.job.toLowerCase()}`}</b>
              <span className="block text-soft">{line(b)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-soft">{empty}</p>}
      {list.length > SHOWN && <p className="mb-3 text-soft">And {list.length - SHOWN} more.</p>}
      {children}
    </section>
  );
}
