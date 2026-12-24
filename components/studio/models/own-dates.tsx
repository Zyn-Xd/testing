"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { call } from "@/components/admin/api";
import { datesText } from "@/lib/platform/bookings/days";
import type { OwnDate } from "@/lib/platform/models/own-page";
import type { DateKind } from "@/lib/platform/models/types";
import { Badge, Button, Chip, Input, Problem, TextButton } from "../ui";

/** A model's own dates, on their private page. */
export function OwnDates({ path, dates, today }: { path: string; dates: OwnDate[]; today: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<DateKind>("unavailable");
  const [from, setFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const [problem, setProblem] = useState("");
  const send = async (method: "POST" | "DELETE", body: object, done: string) => {
    setBusy(true);
    setProblem("");
    setSaid("");
    try {
      await call(method, path, body);
      setSaid(done);
      router.refresh();
      return true;
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That didn’t save. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(await send("POST", { kind, ...Object.fromEntries(new FormData(form)) }, "Saved. Your agency has been told."))) return;
    form.reset();
    setFrom("");
  };
  return (
    <div className="grid gap-5">
      {dates.length > 0 && (
        <ul className="grid gap-1">
          {dates.map((d) => (
            <li key={d.id} id={`date-${d.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Badge tone={d.kind === "travel" ? "plain" : "warn"}>{d.kind === "travel" ? "Travelling" : "Unavailable"}</Badge>
              <b className="font-semibold">{datesText(d.startsOn, d.endsOn)}</b>
              {d.note && <span className="wrap-anywhere">{d.note}</span>}
              {d.mine ? <TextButton disabled={busy} aria-label={`Take off ${datesText(d.startsOn, d.endsOn)}`} onClick={() => void send("DELETE", { id: d.id }, "Taken off.")}>Take off</TextButton> : <span className="text-soft">Added by your agency</span>}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="grid gap-4">
        <div role="group" aria-label="What kind of dates?" className="flex flex-wrap gap-2">
          <Chip on={kind === "unavailable"} onClick={() => setKind("unavailable")}>Unavailable</Chip>
          <Chip on={kind === "travel"} onClick={() => setKind("travel")}>Travelling</Chip>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First day" name="startsOn" type="date" min={today} required onChange={(e) => setFrom(e.target.value)} />
          <Input label="Last day" name="endsOn" type="date" min={from || today} required />
        </div>
        <Input label={kind === "travel" ? "Where to" : "Reason your agency will see"} name="note" maxLength={120} required />
        <Button type="submit" disabled={busy} className="justify-self-start">Add dates</Button>
      </form>
      <p role="status" className="font-semibold empty:hidden">{said}</p>
      <Problem>{problem}</Problem>
    </div>
  );
}
