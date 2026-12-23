"use client";

import { type ComponentProps, useState } from "react";
import type { Named } from "@/lib/platform/castings/types";
import type { Faces } from "@/lib/platform/models/faces";
import { Face } from "../face";
import { Input } from "../ui";

/** A menu whose choices have a value and a name. */
export const Choose = ({ label, choices, none, ...rest }: ComponentProps<"select"> & { label: string; choices: readonly Named[]; none?: string }) => (
  <label className="block font-semibold">
    {label}
    <select className="mt-1.5 block min-h-12 w-full rounded-[14px] border-2 border-line bg-page px-3.5 py-2 font-normal focus:border-ink focus:outline-none" {...rest}>
      {none !== undefined && <option value="">{none}</option>}
      {choices.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select>
  </label>
);

const SHOWN = 100;
/** A list of models to tick, with a box to narrow it down. */
export function ModelPicker({ models, faces, picked, onPick }: { models: Named[]; faces: Faces; picked: string[]; onPick: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const found = models.filter((model) => model.name.toLowerCase().includes(search.trim().toLowerCase()));
  if (!models.length) return <p className="text-soft">There’s nobody left to add. New models are added on the Models page.</p>;
  return (
    <div className="grid gap-3">
      {/* Enter would send the form around it. */}
      <Input label="Find a model" type="search" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
      <fieldset className="max-h-72 overflow-y-auto rounded-[14px] border-2 border-line px-3.5 py-1.5">
        <legend className="sr-only">Models</legend>
        {found.slice(0, SHOWN).map(({ id, name }) => <label key={id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-1.5 transition-colors hover:bg-card"><input type="checkbox" checked={picked.includes(id)} onChange={() => onPick(id)} className="size-5 flex-none accent-red" /><Face name={name} src={faces[id]} />{name}</label>)}
        {!found.length && <p className="py-2 text-soft">Nobody by that name.</p>}
        {found.length > SHOWN && <p className="py-2 text-soft">{found.length - SHOWN} more. Type a name to find them.</p>}
      </fieldset>
    </div>
  );
}
