"use client";

import type { FormEvent } from "react";
import type { BookingFields } from "@/lib/platform/bookings/types";
import { Area, Button, ButtonLink, Card, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { useUnsaved } from "../use-unsaved";
import { Pick } from "../pick";

type Props = { handle: string; id?: string; seen?: string; start: Partial<BookingFields>; clients: { value: string; name: string }[] };

/** Adds a booking, or edits the one with this id. `seen` marks how it looked when the page opened. */
export function BookingForm({ handle, id, seen, start, clients }: Props) {
  const { send, busy, problem } = useSend();
  const unsaved = useUnsaved();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = { ...Object.fromEntries(new FormData(event.currentTarget)), seen };
    const answer = await send<{ id?: string }>(id ? "PUT" : "POST", `${handle}/bookings${id ? `/${id}` : ""}`, fields, false);
    if (!answer) return;
    unsaved.clear();
    location.assign(`/studio/${handle}/bookings/${id ?? answer.id}`);
  };
  return (
    <form onSubmit={submit} onInput={unsaved.touch} className="grid gap-5">
      <Card title="The job">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" name="title" defaultValue={start.title} maxLength={120} required placeholder="Spring lookbook" />
          <Pick label="Client" name="client_id" defaultValue={start.client_id ?? ""} options={clients} empty="No client yet" />
          <Input label="First day" name="starts_on" type="date" defaultValue={start.starts_on ?? ""} />
          <Input label="Last day (if it’s more than one)" name="ends_on" type="date" defaultValue={start.ends_on ?? ""} />
          <Input label="Call time" name="call_time" type="time" defaultValue={start.call_time} />
          <Input label="Location" name="location" defaultValue={start.location} maxLength={300} />
        </div>
      </Card>
      <Card title="Usage">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Media" name="usage_media" defaultValue={start.usage_media} maxLength={200} placeholder="Web and social" />
          <Input label="Territory" name="usage_territory" defaultValue={start.usage_territory} maxLength={200} placeholder="UK" />
          <Input label="Length" name="usage_length" defaultValue={start.usage_length} maxLength={100} placeholder="1 year" />
          <Input label="Last day of use" name="usage_until" type="date" defaultValue={start.usage_until ?? ""} />
        </div>
      </Card>
      <Card title="Notes">
        <div className="grid gap-4 sm:grid-cols-2">
          <Area label="Private notes (only for your team)" name="notes" rows={5} defaultValue={start.notes} maxLength={4000} />
          <Area label="Notes for the call sheet" name="sheet_notes" rows={5} defaultValue={start.sheet_notes} maxLength={4000} />
        </div>
      </Card>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" look="red" disabled={busy}>{id ? "Save" : "Add booking"}</Button>
        <ButtonLink look="quiet" href={`/studio/${handle}/bookings${id ? `/${id}` : ""}`}>Back</ButtonLink>
      </div>
    </form>
  );
}
