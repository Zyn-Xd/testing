"use client";

import { type FormEvent, useState } from "react";
import { average, byScore, nextStages, stageNames } from "@/lib/platform/castings/rules";
import type { CastingStatus, Named, Person, Role } from "@/lib/platform/castings/types";
import type { Faces } from "@/lib/platform/models/faces";
import { Face } from "../face";
import { Badge, Button, Card, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { ModelPicker } from "./parts";

type Props = { path: string; status: CastingStatus; role: Role; people: Person[]; models: Named[]; faces: Faces; canWrite: boolean; me: string };

/** One role: who's been put forward for it and how far they've got. */
export function RolePeople({ path, status, role, people, models, faces, canWrite, me }: Props) {
  const { send, busy, problem } = useSend();
  const [picked, setPicked] = useState<string[]>([]);
  const [best, setBest] = useState(false);
  const scored = people.some((person) => person.scores.length > 0);
  const chosen = people.filter((person) => person.stage === "chosen").length;
  const inRole = new Set(people.map((person) => person.model_id));
  const uninvited = people.filter((person) => !person.invited_at && person.stage !== "passed");
  const invite = () => {
    if (confirm(`Show this casting on the own page of ${uninvited.length === 1 ? uninvited[0].name : `${uninvited.length} models`}? They see the title, role, place, shoot dates and their appointment. They don’t see the client or the brief. Nothing is sent, so make sure they have their link.`)) void send("POST", `${path}/invites`, { people: uninvited.map((person) => person.id) });
  };
  const changing = canWrite && status !== "closed";
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (await send("POST", `${path}/people`, { role_id: role.id, model_ids: picked })) setPicked([]);
  };
  return (
    <Card title={role.name}>
      <p className="font-semibold">{chosen} of {role.wanted} chosen</p>
      {role.needs && <p className="mt-1 whitespace-pre-line text-soft">{role.needs}</p>}
      {scored && <label className="mt-3 flex min-h-11 w-fit items-center gap-2.5 font-semibold"><input type="checkbox" checked={best} onChange={(e) => setBest(e.target.checked)} className="size-5 accent-ink" />Best scores first</label>}
      {people.length ? (
        <ul className="mt-4 divide-y divide-line">
          {(best ? byScore(people) : people).map((person) => {
            const next = nextStages(status, person.stage);
            const mine = person.scores.find((score) => score.user_id === me)?.score;
            return (
              <li key={person.id} className="arrive flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <span className="mr-auto flex items-center gap-3"><Face name={person.name} src={faces[person.model_id]} className="w-11" /><span><b>{person.name}</b>{person.reply && <span className="block text-sm wrap-anywhere">{person.reply}</span>}</span></span>
                {person.scores.length > 0 && <details className="relative"><summary className="flex min-h-11 cursor-pointer items-center font-semibold underline decoration-line underline-offset-4" aria-label={`${person.name}’s scores: ${average(person.scores)} out of 5`}>{average(person.scores)} of 5</summary><ul className="absolute z-20 min-w-44 rounded-[10px] border border-line bg-page p-3 shadow-lg">{person.scores.map((score) => <li key={score.user_id} className="flex justify-between gap-4"><span>{score.name}</span><b>{score.score}</b></li>)}</ul></details>}
                {person.invited_at && <Badge tone={person.answer === "yes" ? "good" : person.answer === "no" ? "bad" : "plain"}>{person.answer === "yes" ? "Coming" : person.answer === "no" ? "Can’t come" : "Invited"}</Badge>}
                <Badge tone={person.stage === "chosen" ? "good" : person.stage === "passed" ? "bad" : "plain"}>{stageNames[person.stage]}</Badge>
                {changing && next.length > 0 && (
                  <select aria-label={`Move ${person.name} to`} value="" disabled={busy} onChange={(e) => void send("PUT", `${path}/people/${person.id}`, { stage: e.target.value })} className="min-h-11 rounded-full border-2 border-line bg-page px-3.5">
                    <option value="" disabled>Move to…</option>
                    {next.map((stage) => <option key={stage} value={stage}>{stageNames[stage]}</option>)}
                  </select>
                )}
                {changing && (
                  <select aria-label={`Your score for ${person.name}`} value={mine ?? ""} disabled={busy} onChange={(e) => void send("PUT", `${path}/people/${person.id}/score`, { score: e.target.value ? Number(e.target.value) : null })} className="min-h-11 rounded-full border-2 border-line bg-page px-3.5">
                    <option value="">{mine ? "No score" : "Score"}</option>
                    {[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score} of 5</option>)}
                  </select>
                )}
                {changing && <TextButton disabled={busy} aria-label={`Remove ${person.name}`} onClick={() => { if (confirm(`Take ${person.name} off this role? Notes about them go too, and their appointments are freed.`)) void send("DELETE", `${path}/people/${person.id}`); }}>Remove</TextButton>}
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-4 text-soft">Nobody has been put forward yet.</p>}
      <Problem className="mt-3 font-semibold text-error empty:hidden">{problem}</Problem>
      {canWrite && status === "open" && uninvited.length > 0 && <Button small look="quiet" className="mt-4" disabled={busy} onClick={invite}>Invite {uninvited.length === 1 ? uninvited[0].name : `all ${uninvited.length}`}</Button>}
      {changing && (
        <details className="mt-4">
          <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Put models forward</summary>
          <form onSubmit={add} className="mt-3 grid gap-3">
            <ModelPicker models={models.filter((model) => !inRole.has(model.id))} faces={faces} picked={picked} onPick={(id) => setPicked((all) => (all.includes(id) ? all.filter((one) => one !== id) : [...all, id]))} />
            <Button type="submit" small look="red" disabled={busy || !picked.length} className="justify-self-start">{picked.length ? `Put ${picked.length} forward` : "Put forward"}</Button>
          </form>
        </details>
      )}
    </Card>
  );
}
