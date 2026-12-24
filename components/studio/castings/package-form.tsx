"use client";

import { type FormEvent, useState } from "react";
import type { Named, PackageItem, PackageRow } from "@/lib/platform/castings/types";
import type { Faces } from "@/lib/platform/models/faces";
import { Face } from "../face";
import { Area, Button, ButtonLink, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { ModelPicker } from "./parts";
import { Pick } from "../pick";

type Start = Omit<PackageRow, "id" | "client_name" | "casting_title" | "shown_at" | "accounts"> & { id?: string };
type Props = { handle: string; start: Start; items: PackageItem[]; models: Named[]; faces: Faces; clients: Named[]; castings: Named[]; answered?: string[] };

export function PackageForm({ handle, start, items, models, faces, clients, castings, answered = [] }: Props) {
  const { send, busy, problem } = useSend();
  const [list, setList] = useState(items);
  const swap = (from: number, to: number) => setList((all) => {
    const next = [...all];
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  });
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const body = { ...fields, models: list.map(({ model_id, note }) => ({ model_id, note })) };
    const answer = await send<{ id?: string }>(start.id ? "PUT" : "POST", `${handle}/castings/packages${start.id ? `/${start.id}` : ""}`, body, false);
    if (answer) location.assign(`/studio/${handle}/castings/packages/${start.id ?? answer.id}`);
  };
  return (
    <form onSubmit={submit} className="grid max-w-[820px] gap-5">
      <Input label="Title (the client sees this)" name="title" defaultValue={start.title} maxLength={120} required />
      <Area label="Message to the client" name="intro" defaultValue={start.intro} rows={4} maxLength={2000} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Pick label="Client" name="client_id" options={clients} empty="No client" defaultValue={start.client_id ?? ""} />
        <Pick label="Casting" name="casting_id" options={castings} empty="No casting" defaultValue={start.casting_id ?? ""} />
      </div>
      <h2 className="mt-3 text-3xl">Models, in order</h2>
      {!list.length && <p className="text-soft">Nobody yet. Tick some names below.</p>}
      <ol className="grid gap-3">
        {list.map((item, i) => (
          <li key={item.model_id} className="arrive grid gap-2 rounded-[28px] border-2 border-line p-4">
            <div className="flex flex-wrap items-center gap-x-2">
              <span className="mr-auto flex items-center gap-3.5"><Face name={item.name} src={faces[item.model_id]} className="w-14 text-lg" /><b>{i + 1}. {item.name}</b></span>
              <div className="flex gap-x-2">
                <TextButton disabled={i === 0} aria-label={`Move ${item.name} up`} onClick={() => swap(i, i - 1)}>Up</TextButton>
                <TextButton disabled={i === list.length - 1} aria-label={`Move ${item.name} down`} onClick={() => swap(i, i + 1)}>Down</TextButton>
                <TextButton aria-label={`Remove ${item.name}`} onClick={() => { if (!answered.includes(item.model_id) || confirm(`Remove ${item.name}? The client’s answers about them go too when you save.`)) setList((all) => all.filter((one) => one.model_id !== item.model_id)); }}>Remove</TextButton>
              </div>
            </div>
            <Area label={`Note about ${item.name} (the client sees this)`} value={item.note} onChange={(e) => setList((all) => all.map((one) => (one.model_id === item.model_id ? { ...one, note: e.target.value } : one)))} rows={2} maxLength={500} />
          </li>
        ))}
      </ol>
      <ModelPicker
        models={models.filter((model) => !list.some((item) => item.model_id === model.id))}
        faces={faces}
        picked={[]}
        onPick={(id) => {
          const model = models.find((one) => one.id === id);
          if (model) setList((all) => [...all, { model_id: id, name: model.name, note: "" }]);
        }}
      />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" look="red" disabled={busy || !list.length || list.length > 60}>Save package</Button>
        <ButtonLink look="quiet" href={`/studio/${handle}/castings/packages${start.id ? `/${start.id}` : ""}`}>Cancel</ButtonLink>
      </div>
      {list.length > 60 && <p className="text-error">A package can have up to 60 models.</p>}
    </form>
  );
}
