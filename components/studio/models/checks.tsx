"use client";

import { type FormEvent, useState } from "react";
import { shortDay } from "@/lib/platform/bookings/days";
import { type CheckKind, checkNames, checksFor, type ModelCheck } from "@/lib/platform/models/check-names";
import { Badge, Button, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { AskButton } from "./ask-button";

export function ChecksCard({ path, checks, minor, today }: { path: string; checks: ModelCheck[]; minor: boolean; today: string }) {
  const { send, busy, problem } = useSend();
  const [editing, setEditing] = useState<CheckKind | null>(null);
  const save = async (event: FormEvent<HTMLFormElement>, kind: CheckKind) => {
    event.preventDefault();
    if (await send("PUT", `${path}/checks/${kind}`, Object.fromEntries(new FormData(event.currentTarget)))) setEditing(null);
  };
  return (
    <Card title="Checks">
      <p className="text-soft">Your own record of what you’ve seen. It isn’t legal advice, and nothing is checked for you. Keep the documents under Files.</p>
      <ul className="mt-3">
        {checksFor(minor, checks).map((kind) => {
          const check = checks.find((c) => c.kind === kind);
          const ended = Boolean(check?.until && check.until < today);
          return (
            <li key={kind} className="border-t border-line py-3 first:border-0">
              {editing === kind ? (
                <form onSubmit={(event) => save(event, kind)} className="grid gap-3">
                  <h3 className="font-semibold">{checkNames[kind]}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="Checked on" name="checked_on" type="date" max={today} required autoFocus defaultValue={check?.checked_on ?? today} />
                    <Input label="Counts until (optional)" name="until" type="date" defaultValue={check?.until ?? ""} />
                  </div>
                  <Input label="Note (optional)" name="note" maxLength={300} defaultValue={check?.note} />
                  <div className="flex flex-wrap gap-2"><Button type="submit" small disabled={busy}>Save</Button><Button small look="quiet" onClick={() => setEditing(null)}>Cancel</Button></div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3">
                  <span className="mr-auto min-w-0"><b className="font-semibold">{checkNames[kind]}</b>{check && <span className="block text-sm text-soft wrap-anywhere">{shortDay(check.checked_on)} by {check.checked_by}{check.until && `, until ${shortDay(check.until)}`}{check.note && `. ${check.note}`}</span>}</span>
                  <Badge tone={!check ? "plain" : ended ? "bad" : "good"}>{!check ? "Not noted" : ended ? "Ended" : "Checked"}</Badge>
                  <TextButton aria-label={`${check ? "Change" : "Note"} ${checkNames[kind]}`} onClick={() => setEditing(kind)}>{check ? "Change" : "Note it"}</TextButton>
                  {check && <AskButton question={`Remove the check “${checkNames[kind]}”?`} yes="Remove" label={`Remove ${checkNames[kind]}`} disabled={busy} onYes={() => void send("DELETE", `${path}/checks/${kind}`)}>Remove</AskButton>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Problem>{problem}</Problem>
    </Card>
  );
}
