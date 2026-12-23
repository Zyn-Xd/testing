"use client";

import { type FormEvent, useState } from "react";
import { dayName } from "@/lib/format";
import type { DateKind, Profile } from "@/lib/platform/models/types";
import { Badge, Button, Card, Chip, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { AskButton } from "./ask-button";

const span = (from: string, to: string) => (from === to ? dayName(from, "en", "short") : `${dayName(from, "en", "short")} to ${dayName(to, "en", "short")}`);

export function DatesCard({ path, dates, bookings, today, canWrite }: { path: string; dates: Profile["dates"]; bookings: Profile["bookings"]; today: string; canWrite: boolean }) {
  const { send, busy, problem } = useSend();
  const [kind, setKind] = useState<DateKind>("unavailable");
  const [from, setFrom] = useState("");

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(await send("POST", `${path}/dates`, { kind, ...Object.fromEntries(new FormData(form)) }))) return;
    form.reset();
    setFrom("");
  };

  return (
    <Card title="Dates">
      {dates.length + bookings.length === 0 && <p>Nothing coming up. This model is free as far as we know.</p>}
      <ul className="grid gap-2">
        {bookings.map((b) => <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1"><Badge tone="good">Booked</Badge><b>{span(b.startsOn, b.endsOn)}</b><span>{b.title}</span></li>)}
        {dates.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge tone={d.kind === "travel" ? "plain" : "warn"}>{d.kind === "travel" ? "Travelling" : "Unavailable"}</Badge>
            <b>{span(d.startsOn, d.endsOn)}</b>
            {d.note && <span className="wrap-anywhere">{d.note}</span>}
            {canWrite && <AskButton disabled={busy} label={`Delete ${span(d.startsOn, d.endsOn)}`} question={`Delete these dates, ${span(d.startsOn, d.endsOn)}?`} yes="Delete" onYes={() => void send("DELETE", `${path}/dates/${d.id}`)}>Delete</AskButton>}
          </li>
        ))}
      </ul>
      {canWrite && (
        <form onSubmit={add} className="mt-5 grid gap-4 border-t-2 border-line pt-5">
          <div role="group" aria-label="What kind of dates?" className="flex flex-wrap gap-2">
            <Chip on={kind === "unavailable"} onClick={() => setKind("unavailable")}>Unavailable</Chip>
            <Chip on={kind === "travel"} onClick={() => setKind("travel")}>Travelling</Chip>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="First day" name="startsOn" type="date" required onChange={(e) => setFrom(e.target.value)} />
            <Input label="Last day" name="endsOn" type="date" min={from || today} required />
            <Input label={kind === "travel" ? "Where to" : "Reason"} name="note" maxLength={120} required />
          </div>
          <p className="text-soft">{kind === "travel" ? "Travel is shown in searches, but the model still counts as free." : "The model won’t come up when someone looks for people free on these days."}</p>
          <Button type="submit" disabled={busy} className="justify-self-start">Add dates</Button>
        </form>
      )}
      <Problem>{problem}</Problem>
    </Card>
  );
}
