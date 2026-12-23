"use client";

import type { FormEvent } from "react";
import { dayName } from "@/lib/format";
import { timeText } from "@/lib/platform/castings/rules";
import type { CastingStatus, Person, Role, Slot } from "@/lib/platform/castings/types";
import type { Faces } from "@/lib/platform/models/faces";
import { Face } from "../face";
import { Button, ButtonLink, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

type Props = { path: string; status: CastingStatus; slots: Slot[]; people: Person[]; faces: Faces; roles: Role[]; canWrite: boolean };

export function Slots({ path, status, slots, people, faces, roles, canWrite }: Props) {
  const { send, busy, problem } = useSend();
  const changing = canWrite && status !== "closed";
  const roleName = new Map(roles.map((role) => [role.id, role.name]));
  const modelOf = new Map(people.map((person) => [person.id, person.model_id]));
  const days = [...new Set(slots.map((slot) => slot.day))];
  const free = slots.filter((slot) => !slot.person_id).length;
  const timed = new Set(slots.map((slot) => modelOf.get(slot.person_id ?? "")));
  const waiting = new Set(people.filter((person) => person.stage !== "passed" && person.answer !== "no" && !timed.has(person.model_id)).map((person) => person.model_id)).size;
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { day, starts, length, count, place } = Object.fromEntries(new FormData(event.currentTarget));
    await send("POST", `${path}/slots`, { day, starts, length: Number(length), count: Number(count), place });
  };
  return (
    <Card title="Appointments">
      {!slots.length && <p className="text-soft">No appointments yet.{changing && " Add some times below, then give each one to someone."}</p>}
      {slots.length > 0 && <ButtonLink small look="quiet" href={`/studio/${path}/times`}>Running order</ButtonLink>}
      {slots.some((slot) => slot.person_id) && <ButtonLink small look="quiet" icon="calendar" className="ml-2" href={`/api/studio/${path}/calendar`}>Calendar file</ButtonLink>}
      {changing && status === "draft" && slots.length > 0 && <p className="text-soft">Open the casting to give these times to people.</p>}
      {days.map((day) => (
        <section key={day} className="mt-3">
          <h3 className="text-2xl">{dayName(day)}</h3>
          <ul className="divide-y divide-line">
            {slots.filter((slot) => slot.day === day).map((slot) => {
              const time = `${timeText(slot.starts)} to ${timeText(slot.ends)}`;
              const spoken = slot.place ? `${time}, ${slot.place}` : time; // Two rooms can have the same time.
              return (
                <li key={slot.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                  <span className="mr-auto"><b>{time}</b>{slot.place && <span className="block text-soft">{slot.place}</span>}</span>
                  {slot.person_id ? <span className="arrive flex items-center gap-2.5"><Face name={slot.person_name ?? ""} src={faces[modelOf.get(slot.person_id) ?? ""]} />{slot.person_name}</span> : !(changing && status === "open") && <span className="text-soft">Free</span>}
                  {changing && slot.person_id && <TextButton disabled={busy} aria-label={`Free ${spoken}`} onClick={() => void send("PUT", `${path}/slots/${slot.id}`, { person_id: null })}>Free it</TextButton>}
                  {changing && !slot.person_id && status === "open" && (
                    <select aria-label={`Who comes at ${spoken}`} value="" disabled={busy} onChange={(e) => void send("PUT", `${path}/slots/${slot.id}`, { person_id: e.target.value })} className="min-h-11 max-w-full rounded-full border-2 border-line bg-page px-3.5">
                      <option value="" disabled>Give to…</option>
                      {people.filter((person) => person.stage !== "passed").map((person) => <option key={person.id} value={person.id}>{person.name} ({roleName.get(person.role_id)})</option>)}
                    </select>
                  )}
                  {changing && <TextButton disabled={busy} aria-label={`Delete ${spoken}`} onClick={() => { if (confirm(`Delete the ${time} appointment${slot.person_name ? ` with ${slot.person_name}` : ""}?`)) void send("DELETE", `${path}/slots/${slot.id}`); }}>Delete</TextButton>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {changing && status === "open" && free > 0 && waiting > 0 && <Button small look="quiet" className="mt-3" disabled={busy} onClick={() => { if (confirm(`Give out ${Math.min(free, waiting)} free ${Math.min(free, waiting) === 1 ? "time" : "times"} in name order? Nobody is told, so let them know yourself.`)) void send("POST", `${path}/slots/fill`, {}); }}>Give out the free times</Button>}
      <Problem className="mt-3 font-semibold text-error empty:hidden">{problem}</Problem>
      {changing && (
        <details className="mt-4">
          <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Add times</summary>
          <form onSubmit={add} className="mt-3 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Day" name="day" type="date" required />
              <Input label="First one starts" name="starts" type="time" defaultValue="10:00" required />
              <Input label="Minutes each" name="length" type="number" min={5} max={480} defaultValue={15} required />
              <Input label="How many, one after another" name="count" type="number" min={1} max={50} defaultValue={8} required />
            </div>
            <Input label="Place" name="place" maxLength={200} placeholder="Studio 1" />
            <p className="text-soft">Two rooms at once? Add the times twice, with a different place each time.</p>
            <p className="text-soft">Nobody is told about these times. Let people know yourself.</p>
            <Button type="submit" small look="red" disabled={busy} className="justify-self-start">Add times</Button>
          </form>
        </details>
      )}
    </Card>
  );
}
