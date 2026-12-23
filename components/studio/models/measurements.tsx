"use client";

import { type FormEvent, useState } from "react";
import { dayName, sizeText } from "@/lib/format";
import { changeText, sizes } from "@/lib/platform/models/rules";
import type { DatedMeasurements } from "@/lib/platform/models/types";
import { Button, Card, Input, Problem, Table, TextButton } from "../ui";
import { useSend } from "../use-send";
import { AskButton } from "./ask-button";

type Props = { path: string; list: DatedMeasurements[]; today: string; canWrite: boolean };

export function MeasurementsCard({ path, list, today, canWrite }: Props) {
  const { send, busy, problem } = useSend();
  const [open, setOpen] = useState(false);
  const latest = list[0];

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const numbers = Object.fromEntries(sizes.map(({ key }) => [key, form.get(key) ? Number(form.get(key)) : null]));
    if (await send("PUT", `${path}/measurements`, { ...numbers, takenOn: form.get("takenOn"), hair: form.get("hair"), eyes: form.get("eyes") })) setOpen(false);
  };

  return (
    <Card title="Measurements">
      {latest ? (
        <>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
            {sizes.map(({ key, name }) => <Fact key={key} name={name} value={latest[key] === null ? "" : key === "shoe" ? String(latest.shoe) : `${sizeText(latest[key]!, "cm", "en")} (${sizeText(latest[key]!, "in", "en", name)})`} />)}
            <Fact name="Hair" value={latest.hair} />
            <Fact name="Eyes" value={latest.eyes} />
          </dl>
          <p className="mt-4 text-soft">Measured {dayName(latest.takenOn)}</p>
        </>
      ) : <p>No measurements yet.{canWrite && " Add the first set below."}</p>}

      {canWrite && !open && <TextButton className="mt-2 -ml-2" onClick={() => setOpen(true)}>{latest ? "Update measurements" : "Add measurements"}</TextButton>}
      {open && (
        <form onSubmit={save} className="mt-5 grid gap-4 border-t-2 border-line pt-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Date measured" name="takenOn" type="date" max={today} defaultValue={today} required />
            {sizes.map(({ key, name, min, max }) => <Input key={key} label={key === "shoe" ? name : `${name} in cm`} name={key} type="number" min={min} max={max} step={0.5} defaultValue={latest?.[key] ?? ""} />)}
            <Input label="Hair" name="hair" maxLength={40} defaultValue={latest?.hair} />
            <Input label="Eyes" name="eyes" maxLength={40} defaultValue={latest?.eyes} />
          </div>
          <p className="text-soft">Saving a day that’s already in the history replaces it.</p>
          <div className="flex flex-wrap gap-2.5"><Button type="submit" look="red" disabled={busy}>Save measurements</Button><Button look="quiet" onClick={() => setOpen(false)}>Cancel</Button></div>
        </form>
      )}
      <Problem>{problem}</Problem>

      {(list.length > 1 || (canWrite && latest)) && (
        <details className="mt-3">
          <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">History</summary>
          <Table label="Measurement history" head={["Date", ...sizes.map((s) => s.name), "Hair", "Eyes", ...(canWrite ? ["Change"] : [])]}>
            {list.map((set, i) => (
              <tr key={set.takenOn}>
                <th scope="row" className="border-t border-line font-semibold whitespace-nowrap">{dayName(set.takenOn, "en", "short")}</th>
                {sizes.map(({ key }) => {
                  const change = changeText(set[key], list[i + 1]?.[key]);
                  return <td key={key} className="whitespace-nowrap">{set[key] ?? "–"}{change && <b> ({change})</b>}</td>;
                })}
                <td>{set.hair || "–"}</td>
                <td>{set.eyes || "–"}</td>
                {canWrite && <td><AskButton disabled={busy} label={`Delete the measurements from ${dayName(set.takenOn)}`} question={`Delete the measurements from ${dayName(set.takenOn)}?`} yes="Delete" onYes={() => void send("DELETE", `${path}/measurements/${set.takenOn}`)}>Delete</AskButton></td>}
              </tr>
            ))}
          </Table>
        </details>
      )}
    </Card>
  );
}
const Fact = ({ name, value }: { name: string; value: string }) => <div><dt className="text-soft">{name}</dt><dd className="font-semibold">{value || "–"}</dd></div>;
