"use client";

import { useEffect, useRef, useState } from "react";
import { idle, standing } from "@/lib/game/body/pose";
import type { Slot } from "@/lib/game/clothes";
import { dressyOf, warmthOf, wishCount } from "@/lib/game/judge";
import { type Look, missing, surprise } from "@/lib/game/look";
import type { Show } from "@/lib/game/shows";
import type { Theatre } from "@/lib/game/stage/theatre";
import { type View, viewNames, views } from "@/lib/game/stage/views";
import { Button, TextButton } from "../studio/ui";
import { Live } from "./live";
import { Wardrobe } from "./wardrobe";

type Props = { show: Show | null; look: Look; onLook: (look: Look) => void; onWalk: () => void; onKeep: (photo: string) => void; onLeave: () => void };
type Steps = { past: Look[]; next: Look[] };
const STEPS = 60;
/** Where the camera goes for each part of the wardrobe. */
const bestView: Record<Slot | "person", View> = { person: "face", dress: "all", top: "top", bottom: "legs", coat: "all", shoes: "feet", bag: "all", hat: "face", extra: "face" };
const glass = "min-h-11 rounded-full px-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/15 aria-pressed:bg-white aria-pressed:text-black";

/** Dressing the model, with what the client asked for beside it. */
export function Dressing({ show, look, onLook, onWalk, onKeep, onLeave }: Props) {
  const [{ past, next }, setSteps] = useState<Steps>({ past: [], next: [] });
  const [kept, setKept] = useState(false);
  const [view, setView] = useState<View>("all");
  const [stage, setStage] = useState<Theatre | null>(null);
  const change = (to: Look) => { setSteps({ past: [...past.slice(-STEPS), look], next: [] }); setKept(false); onLook(to); };
  const go = (to: Look, steps: Steps) => { setSteps(steps); setKept(false); onLook(to); };
  const need = missing(look);

  const started = useRef(false);
  useEffect(() => {
    if (!stage) return;
    stage.look(views[view], !started.current);
    started.current = true;
  }, [stage, view]);
  useEffect(() => {
    if (!stage) return;
    stage.face();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { stage.pose(standing); return; }
    let seconds = 0;
    stage.onFrame = (since) => stage.pose(idle((seconds += since)));
    return () => { stage.onFrame = null; };
  }, [stage]);

  return (
    <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="z-10 max-lg:sticky max-lg:top-0 max-lg:-mx-5 max-lg:bg-page max-lg:pb-1 sm:max-lg:-mx-8 lg:sticky lg:top-6">
        <Live look={look} set={show?.set ?? "gallery"} label="Your model, dressed so far. Drag to turn them." onStage={setStage} onTurn={(by) => stage?.turn(by)} className="h-[46svh] w-full lg:h-[min(80svh,860px)] lg:rounded-[14px]">
          {stage && (
            <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1">
              <div role="group" aria-label="Look at" className="flex rounded-full bg-black/55 p-0.5">{(Object.keys(viewNames) as View[]).map((one) => <button key={one} type="button" aria-pressed={view === one} onClick={() => setView(one)} className={glass}>{viewNames[one]}</button>)}</div>
              <div role="group" aria-label="Turn the model" className="flex rounded-full bg-black/55 p-0.5">{([[-1, "Turn left", "M15 5l-7 7 7 7"], [1, "Turn right", "M9 5l7 7-7 7"]] as const).map(([way, name, line]) => <button key={name} type="button" aria-label={name} onClick={() => stage.turn((way * Math.PI) / 4)} className="grid size-11 place-items-center rounded-full hover:bg-white/15"><svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={line} /></svg></button>)}</div>
            </div>
          )}
        </Live>
        <div className="mt-1 flex flex-wrap gap-x-1 max-lg:px-3">
          <TextButton disabled={!past.length} onClick={() => go(past[past.length - 1], { past: past.slice(0, -1), next: [look, ...next] })}>Undo</TextButton>
          <TextButton disabled={!next.length} onClick={() => go(next[0], { past: [...past, look], next: next.slice(1) })}>Redo</TextButton>
          <TextButton onClick={() => { setView("all"); change(surprise(look)); }}>Surprise me</TextButton>
          <TextButton disabled={!Object.keys(look.wears).length} onClick={() => change({ ...look, wears: {} })}>Start again</TextButton>
        </div>
      </div>
      <div className="grid min-w-0 gap-7">
        <div>
          <h1 tabIndex={-1} className="text-[clamp(34px,4.4vw,56px)] outline-none">{show ? show.name : "Just dress up"}</h1>
          <p className="mt-3 text-lg">{show ? <><b className="font-semibold">{show.client}: </b>{show.ask}</> : "No client and no marks. Put together whatever you like."}</p>
          {show && <Asks show={show} look={look} />}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button look="red" disabled={need !== ""} onClick={onWalk}>To the catwalk</Button>
            <Button look="quiet" disabled={need !== "" || kept} onClick={() => { onKeep(stage?.photo() ?? ""); setKept(true); }}>{kept ? "In your lookbook" : "Keep this look"}</Button>
            <TextButton onClick={onLeave}>All shows</TextButton>
          </div>
          <p role="status" className="mt-2 text-soft empty:hidden">{need && `Before they can go: ${need}.`}</p>
        </div>
        <Wardrobe look={look} onLook={change} onOpen={(part) => setView(bestView[part])} />
      </div>
    </div>
  );
}

function Asks({ show, look }: { show: Show; look: Look }) {
  const found = wishCount(show.wish, look);
  return (
    <dl className="mt-5 grid gap-x-8 gap-y-4 border-y border-line py-4 sm:grid-cols-2">
      <Meter name="Warmth" ends={["Light", "Wrapped up"]} now={warmthOf(look)} most={14} want={show.warm} />
      <Meter name="Dressed up" ends={["Casual", "Formal"]} now={dressyOf(look)} most={3} want={show.dressy} />
      <div><dt className="text-sm text-soft">Colours</dt><dd className="font-semibold">{show.colours.words}</dd></div>
      <div><dt className="text-sm text-soft">Their wish</dt><dd className="font-semibold">{show.wish.words}<span className="font-normal text-soft">{` (${Math.min(found, show.wish.pieces)} of ${show.wish.pieces})`}</span></dd></div>
    </dl>
  );
}
/** Where the outfit is, and the stretch the client wants it in. */
function Meter({ name, ends, now, most, want: [from, to] }: { name: string; ends: [string, string]; now: number; most: number; want: readonly [number, number] }) {
  const at = (value: number) => `${Math.min(100, (value / most) * 94 + 3)}%`;
  const state = now < from ? "too low" : now > to ? "too high" : "right";
  return (
    <div>
      <dt className="flex justify-between text-sm text-soft"><span>{name}</span><span className="font-semibold text-ink">{state === "right" ? "Just right" : state === "too low" ? "More" : "Less"}</span></dt>
      <dd>
        <span aria-hidden className="relative my-2 block h-2.5 rounded-full bg-line"><span className="absolute inset-y-0 rounded-full bg-red" style={{ left: `calc(${at(from)} - 8px)`, right: `calc(100% - ${at(to)} - 8px)` }} /><span className="absolute top-1/2 h-6 w-1.5 -translate-1/2 rounded-full bg-ink outline-2 outline-page transition-[left] duration-300" style={{ left: at(now) }} /></span>
        <span className="flex justify-between text-sm text-soft"><span>{ends[0]}</span><span>{ends[1]}</span></span>
      </dd>
    </div>
  );
}
