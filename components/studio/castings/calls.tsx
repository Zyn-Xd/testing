"use client";

import { type FormEvent, useState } from "react";
import { shortDay } from "@/lib/platform/bookings/days";
import type { Call } from "@/lib/platform/castings/calls";
import type { CastingStatus, Role } from "@/lib/platform/castings/types";
import { AskButton } from "../models/ask-button";
import { Area, Badge, Button, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

type Props = { path: string; roles: Role[]; calls: (Call & { applied: number })[]; status: CastingStatus; today: string; live: boolean; french: boolean };

/** Puts roles on the agency's website, where anyone can apply for them. */
export function Calls({ path, roles, calls, status, today, live, french }: Props) {
  const { send, busy, problem } = useSend();
  const [editing, setEditing] = useState<string | null>(null);
  const save = async (event: FormEvent<HTMLFormElement>, role: string) => {
    event.preventDefault();
    if (await send("PUT", `${path}/calls/${role}`, Object.fromEntries(new FormData(event.currentTarget)))) setEditing(null);
  };
  return (
    <Card title="On your website">
      <p className="text-soft">Let anyone apply for a role from the Castings page of your website. Write it for the public: the client and the brief aren’t shown, but the place and shoot dates are.</p>
      {!live && <p className="mt-2 font-semibold">Your website isn’t published yet, so nobody can see these.</p>}
      <ul className="mt-3">
        {roles.map((role) => {
          const call = calls.find((c) => c.role_id === role.id);
          const seen = status === "open" && call && call.closes_on >= today;
          return (
            <li key={role.id} className="border-t border-line py-3 first:border-0">
              {editing === role.id ? (
                <form onSubmit={(event) => save(event, role.id)} className="grid gap-3">
                  <Input label="Title" name="title_en" maxLength={120} required autoFocus defaultValue={call?.title_en ?? role.name} />
                  {french && <Input label="Title in French (optional)" name="title_fr" maxLength={120} defaultValue={call?.title_fr} />}
                  <Area label="Who you’re looking for" name="words_en" rows={4} maxLength={2000} required defaultValue={call?.words_en ?? role.needs} />
                  {french && <Area label="In French (optional)" name="words_fr" rows={4} maxLength={2000} defaultValue={call?.words_fr} />}
                  <Input label="Last day to apply" name="closes_on" type="date" min={today} required defaultValue={call?.closes_on} className="max-w-[220px]" />
                  <div className="flex flex-wrap gap-2"><Button type="submit" small disabled={busy}>{call ? "Save" : "Put on the website"}</Button><Button small look="quiet" onClick={() => setEditing(null)}>Cancel</Button></div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3">
                  <span className="mr-auto"><b className="font-semibold wrap-anywhere">{role.name}</b>{call && <span className="block text-sm text-soft">Until {shortDay(call.closes_on)}, {call.applied} applied</span>}</span>
                  {call && <Badge tone={seen ? "good" : "plain"}>{seen ? "Open" : call.closes_on < today ? "Ended" : status === "draft" ? "Waiting for the casting to open" : "Closed"}</Badge>}
                  {status !== "closed" && <TextButton aria-label={`${call ? "Change" : "Advertise"} ${role.name}`} onClick={() => setEditing(role.id)}>{call ? "Change" : "Advertise"}</TextButton>}
                  {call && <AskButton question={`Take ${role.name} off the website? Applications you already have stay.`} yes="Take off" label={`Take ${role.name} off the website`} disabled={busy} onYes={() => void send("DELETE", `${path}/calls/${role.id}`)}>Take off</AskButton>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!roles.length && <p className="mt-2">Add a role first.</p>}
      <Problem>{problem}</Problem>
    </Card>
  );
}
