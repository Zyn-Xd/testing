"use client";

import { type FormEvent, useState } from "react";
import { nextStages, stageNames } from "@/lib/platform/castings/rules";
import type { CastingStatus, Named, Person, Role } from "@/lib/platform/castings/types";
import { Badge, Button, Card, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { ModelPicker } from "./parts";

type Props = { path: string; status: CastingStatus; role: Role; people: Person[]; models: Named[]; canWrite: boolean };

/** One role: who's been put forward for it and how far they've got. */
export function RolePeople({ path, status, role, people, models, canWrite }: Props) {
  const { send, busy, problem } = useSend();
  const [picked, setPicked] = useState<string[]>([]);
  const chosen = people.filter((person) => person.stage === "chosen").length;
  const inRole = new Set(people.map((person) => person.model_id));
  const changing = canWrite && status !== "closed";
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (await send("POST", `${path}/people`, { role_id: role.id, model_ids: picked })) setPicked([]);
  };
  return (
    <Card title={role.name}>
      <p className="font-semibold">{chosen} of {role.wanted} chosen</p>
      {role.needs && <p className="mt-1 whitespace-pre-line text-soft">{role.needs}</p>}
      {people.length ? (
        <ul className="mt-4 divide-y divide-line">
          {people.map((person) => {
            const next = nextStages(status, person.stage);
            return (
              <li key={person.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <b className="mr-auto">{person.name}</b>
                <Badge tone={person.stage === "chosen" ? "good" : person.stage === "passed" ? "bad" : "plain"}>{stageNames[person.stage]}</Badge>
                {changing && next.length > 0 && (
                  <select aria-label={`Move ${person.name} to`} value="" disabled={busy} onChange={(e) => void send("PUT", `${path}/people/${person.id}`, { stage: e.target.value })} className="min-h-11 rounded-full border-2 border-line bg-page px-3.5">
                    <option value="" disabled>Move to…</option>
                    {next.map((stage) => <option key={stage} value={stage}>{stageNames[stage]}</option>)}
                  </select>
                )}
                {changing && <TextButton disabled={busy} aria-label={`Remove ${person.name}`} onClick={() => { if (confirm(`Take ${person.name} off this role? Notes about them go too, and their appointments are freed.`)) void send("DELETE", `${path}/people/${person.id}`); }}>Remove</TextButton>}
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-4 text-soft">Nobody has been put forward yet.</p>}
      <Problem className="mt-3 font-semibold text-error empty:hidden">{problem}</Problem>
      {changing && (
        <details className="mt-4">
          <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Put models forward</summary>
          <form onSubmit={add} className="mt-3 grid gap-3">
            <ModelPicker models={models.filter((model) => !inRole.has(model.id))} picked={picked} onPick={(id) => setPicked((all) => (all.includes(id) ? all.filter((one) => one !== id) : [...all, id]))} />
            <Button type="submit" small look="red" disabled={busy || !picked.length} className="justify-self-start">{picked.length ? `Put ${picked.length} forward` : "Put forward"}</Button>
          </form>
        </details>
      )}
    </Card>
  );
}
