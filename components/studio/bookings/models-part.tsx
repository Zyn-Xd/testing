"use client";

import { type FormEvent, useState } from "react";
import { datesText, optionRuns, rankName, type OptionRun } from "@/lib/platform/bookings/days";
import type { BookedModel, OptionDay } from "@/lib/platform/bookings/types";
import type { Faces } from "@/lib/platform/models/faces";
import { moneyText, readMoney } from "@/lib/platform/money";
import type { JobStatus } from "@/lib/platform/types";
import { Face } from "../face";
import { Badge, Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "../pick";

type Props = {
  path: string; status: JobStatus; today: string; currency: string; canWrite: boolean; canMoney: boolean;
  models: BookedModel[]; faces: Faces; options: OptionDay[]; optionUntil: string | null;
  /** Active models who aren't on the booking yet. */
  others: { value: string; name: string }[];
};
const amount = (pence: number) => (pence / 100).toFixed(2);
const notMoney = "Write the fee as an amount, such as 450 or 450.50.";

export function ModelsPart({ path, status, today, currency, canWrite, canMoney, models, faces, options, optionUntil, others }: Props) {
  const { send, busy, problem, setProblem } = useSend();
  const [editing, setEditing] = useState<string | null>(null);

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const typed = String(data.get("fee") ?? "").trim();
    const fee = typed ? readMoney(typed) : undefined;
    if (fee === null) return setProblem(notMoney);
    if (await send("POST", `${path}/models`, { model: data.get("model"), fee })) form.reset();
  };
  const saveFee = async (event: FormEvent<HTMLFormElement>, model: string) => {
    event.preventDefault();
    const fee = readMoney(String(new FormData(event.currentTarget).get("fee")));
    if (fee === null) return setProblem(notMoney);
    if (await send("PUT", `${path}/models/${model}`, { fee })) setEditing(null);
  };
  const remove = (model: BookedModel) => {
    if (window.confirm(`Take ${model.name} off this booking?${status === "option" ? " Their options are released." : ""}`)) send("DELETE", `${path}/models/${model.model_id}`);
  };
  const setUntil = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send("PUT", `${path}/options`, { until: new FormData(event.currentTarget).get("until") });
  };

  return (
    <div className="grid gap-5">
      {models.length === 0 && <p className="text-soft">No models yet.{canWrite && " Add one below."}</p>}
      <ul className="grid gap-3">
        {models.map((model) => (
          <li key={model.model_id} className="arrive grid gap-3 rounded-[10px] bg-card p-3">
            <div className="flex flex-wrap items-center gap-x-4">
              <Face name={model.name} src={faces[model.model_id]} className="w-14 text-lg" />
              <span className="mr-auto"><b className="text-xl">{model.name}</b>{model.answer && <span className="flex flex-wrap items-center gap-x-2"><Badge tone={model.answer === "yes" ? "good" : "bad"}>{model.answer === "yes" ? "Said yes" : "Said they can’t"}</Badge>{model.reply && <span className="text-sm wrap-anywhere">{model.reply}</span>}</span>}</span>
              <div className="flex flex-wrap items-center gap-x-2">
                {canMoney && editing !== model.model_id && <span>{moneyText(model.fee ?? 0, currency)}</span>}
                {canMoney && editing !== model.model_id && <TextButton aria-label={`Change ${model.name}’s fee`} onClick={() => setEditing(model.model_id)}>Change fee</TextButton>}
                {canWrite && <TextButton aria-label={`Take ${model.name} off`} disabled={busy} onClick={() => remove(model)}>Take off</TextButton>}
              </div>
            </div>
            {editing === model.model_id && (
              <form onSubmit={(event) => saveFee(event, model.model_id)} className="flex flex-wrap items-end gap-2.5">
                <Input label={`Fee for ${model.name} (${currency})`} name="fee" inputMode="decimal" defaultValue={amount(model.fee ?? 0)} autoFocus required className="max-w-[220px]" />
                <Button type="submit" small disabled={busy}>Save</Button>
                <Button small look="quiet" onClick={() => setEditing(null)}>Not now</Button>
              </form>
            )}
            <Options runs={optionRuns(options.filter((o) => o.model_id === model.model_id))} name={model.name} canWrite={canWrite && status === "option"} busy={busy} change={(method, { from, to }) => send(method, `${path}/options`, { model: model.model_id, from, to })} first={({ from, to }) => send("POST", `${path}/options/first`, { model: model.model_id, from, to })} />
          </li>
        ))}
      </ul>
      {status === "option" && (
        canWrite ? (
          <form onSubmit={setUntil} className="flex flex-wrap items-end gap-2.5">
            <Input key={optionUntil} label="Options hold until (empty for no end)" name="until" type="date" min={today} defaultValue={optionUntil ?? ""} className="max-w-[320px]" />
            <Button type="submit" small look="quiet" disabled={busy}>Save</Button>
            {optionUntil && optionUntil < today && <p className="w-full">These options ended on {datesText(optionUntil, null)}. Choosing a new date puts them at the back of the queue.</p>}
          </form>
        ) : <p>Options hold {optionUntil ? `until ${datesText(optionUntil, null)}` : "with no end date"}.</p>
      )}
      {canWrite && (others.length > 0 ? (
        <form onSubmit={add} className="flex flex-wrap items-end gap-2.5 border-t border-line pt-5">
          <div className="grow basis-[220px]"><Pick label="Add a model" name="model" options={others} empty="Choose a model" required defaultValue="" /></div>
          {canMoney && <Input label={`Fee (${currency})`} name="fee" inputMode="decimal" className="basis-[140px]" />}
          <Button type="submit" small disabled={busy}>Add</Button>
        </form>
      ) : <p className="text-soft">{models.length ? "Everyone active is on this booking." : "Add models to your workspace first, then put them on bookings here."}</p>)}
      <Problem>{problem}</Problem>
    </div>
  );
}

type OptionsProps = { runs: OptionRun[]; name: string; canWrite: boolean; busy: boolean; change: (method: "POST" | "DELETE", run: OptionRun) => void; first: (run: OptionRun) => void };
/** One model's place in the queue, with days in a row together. */
const Options = ({ runs, name, canWrite, busy, change, first }: OptionsProps) => runs.length > 0 && (
  <ul className="grid gap-1" aria-label={`Options for ${name}`}>
    {runs.map((run) => {
      const days = datesText(run.from, run.to);
      return (
        <li key={run.from} className="flex flex-wrap items-center gap-x-3">
          <Badge tone={run.state !== "live" ? "bad" : run.rank === 1 ? "good" : "warn"}>{run.state === "live" ? rankName(run.rank) : run.state === "released" ? "Released" : "Ended"}</Badge>
          <span className="mr-auto">{days}</span>
          {canWrite && run.state === "released" && <TextButton disabled={busy} aria-label={`Place ${name}’s option again, ${days}`} onClick={() => change("POST", run)}>Place again</TextButton>}
          {canWrite && run.state === "live" && run.rank > 1 && <TextButton disabled={busy} aria-label={`Put ${name}’s option first, ${days}`} onClick={() => { if (window.confirm(`Put this booking first for ${name} on ${days}? The bookings in front move down one.`)) first(run); }}>Put first</TextButton>}
          {canWrite && run.state === "live" && <TextButton disabled={busy} aria-label={`Release ${name}’s option, ${days}`} onClick={() => { if (window.confirm(`Release the option on ${name} for ${days}? Anyone behind moves up.`)) change("DELETE", run); }}>Release</TextButton>}
        </li>
      );
    })}
  </ul>
);
