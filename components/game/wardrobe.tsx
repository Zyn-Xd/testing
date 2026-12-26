"use client";

import { useState } from "react";
import { colourIds, colours, items, itemOf, patternIds, patterns, type Slot, slotNames, slots } from "@/lib/game/clothes";
import { builds, hairColourNames, hairColours, hairNames, hairs, type Look, models, type Person, skinNames, skins, startOf, takeOff, wear } from "@/lib/game/look";
import { cn } from "@/lib/cn";
import { tab, TextButton } from "../studio/ui";

const swatch = "size-11 flex-none rounded-full border-2 border-page outline-2 outline-offset-0 outline-line transition aria-pressed:outline-[3px] aria-pressed:outline-ink";

const pick = "group block w-full rounded-[10px] border-2 border-transparent bg-card p-1.5 text-sm leading-tight font-semibold transition-colors hover:border-line aria-pressed:border-ink";
/** Always on light grey, or black clothes would vanish in dark mode. */
const Thumb = ({ name, className }: { name: string; className: string }) => <img src={`/play/thumb/${name}.webp`} alt="" loading="lazy" draggable={false} className={cn("mb-1.5 w-full rounded-[6px] bg-[#e4e6ea] object-contain transition-transform duration-300 group-hover:scale-[1.03]", className)} />;

type Props = { look: Look; onLook: (look: Look) => void; onOpen: (part: Slot | "person") => void };
export function Wardrobe({ look, onLook, onOpen }: Props) {
  const [open, setOpen] = useState<Slot | "person">("person");
  const worn = open === "person" ? undefined : look.wears[open];
  return (
    <div>
      <nav aria-label="What to change" className="relative -mx-5 flex gap-1 overflow-x-auto px-5 pb-2 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:px-0">
        {(["person", ...slots] as const).map((slot) => <button key={slot} type="button" aria-current={open === slot ? "true" : undefined} onClick={() => { setOpen(slot); onOpen(slot); }} className={cn(tab, "flex-none")}>{slot === "person" ? "Model" : slotNames[slot]}{slot !== "person" && look.wears[slot] && <span className="size-2 rounded-full bg-red"><span className="sr-only">, one on</span></span>}</button>)}
      </nav>
      {open === "person" ? <PersonPicks person={look.person} onPerson={(person) => onLook({ ...look, person })} /> : (
        <>
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
            {items.filter((item) => item.slot === open).map((item) => (
              <li key={item.id}>
                <button type="button" aria-pressed={worn?.id === item.id} onClick={() => onLook(worn?.id === item.id ? takeOff(look, open) : wear(look, { id: item.id, colour: worn?.colour ?? item.first, pattern: worn?.pattern ?? "plain" }))} className={pick}>
                  <Thumb name={`item-${item.id}`} className="h-28" />{item.name}
                </button>
              </li>
            ))}
          </ul>
          {worn ? (
            <div className="arrive mt-5 grid gap-4">
              <fieldset><legend className="mb-2 font-semibold">{`Colour of the ${itemOf(worn.id)!.name.toLowerCase()}`}</legend><div className="flex flex-wrap gap-2.5">{colourIds.map((colour) => <button key={colour} type="button" aria-label={colours[colour].name} title={colours[colour].name} aria-pressed={worn.colour === colour} onClick={() => onLook(wear(look, { ...worn, colour }))} className={swatch} style={{ background: colours[colour].hex }} />)}</div></fieldset>
              <fieldset><legend className="mb-1 font-semibold">Pattern</legend><div className="flex flex-wrap gap-1">{patternIds.map((pattern) => <button key={pattern} type="button" aria-pressed={worn.pattern === pattern} onClick={() => onLook(wear(look, { ...worn, pattern }))} className="min-h-11 rounded-[10px] px-3 font-semibold text-soft hover:bg-card aria-pressed:bg-ink aria-pressed:text-page">{patterns[pattern]}</button>)}</div></fieldset>
              <div><TextButton onClick={() => onLook(takeOff(look, open))}>{`Take off the ${itemOf(worn.id)!.name.toLowerCase()}`}</TextButton></div>
            </div>
          ) : <p className="mt-4 text-soft">Choose one to put it on. Then you can change its colour and pattern.</p>}
        </>
      )}
    </div>
  );
}

function PersonPicks({ person, onPerson }: { person: Person; onPerson: (person: Person) => void }) {
  const dots = (label: string, all: readonly string[], names: readonly string[], now: number, key: "skin" | "hairColour") => (
    <fieldset><legend className="mb-2 font-semibold">{label}</legend><div className="flex flex-wrap gap-2.5">{all.map((hex, i) => <button key={hex} type="button" aria-label={names[i]} title={names[i]} aria-pressed={now === i} onClick={() => onPerson({ ...person, [key]: i })} className={swatch} style={{ background: hex }} />)}</div></fieldset>
  );
  return (
    <div className="mt-4 grid gap-6">
      <fieldset><legend className="mb-2 font-semibold">Who’s walking</legend><div className="grid grid-cols-4 gap-2">{models.map(({ id, name }) => <button key={id} type="button" aria-pressed={person.model === id} onClick={() => onPerson(startOf(id, person.build))} className={pick}><Thumb name={`model-${id}`} className="aspect-5/6 object-cover" />{name}</button>)}</div></fieldset>
      {dots("Skin", skins, skinNames, person.skin, "skin")}
      <fieldset><legend className="mb-2 font-semibold">Hair</legend><div className="grid grid-cols-4 gap-2 sm:grid-cols-5">{hairs.map((hair) => <button key={hair} type="button" aria-pressed={person.hair === hair} onClick={() => onPerson({ ...person, hair })} className={pick}><Thumb name={`hair-${hair}`} className="aspect-square object-cover object-top" />{hairNames[hair]}</button>)}</div></fieldset>
      {dots("Hair colour", hairColours, hairColourNames, person.hairColour, "hairColour")}
      <fieldset><legend className="mb-1 font-semibold">Build</legend><div className="flex flex-wrap gap-1">{builds.map((build, i) => <button key={build} type="button" aria-pressed={person.build === i} onClick={() => onPerson({ ...person, build: i })} className="min-h-11 rounded-[10px] px-3 font-semibold text-soft hover:bg-card aria-pressed:bg-ink aria-pressed:text-page">{build}</button>)}</div></fieldset>
    </div>
  );
}
