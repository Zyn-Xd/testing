"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Look } from "@/lib/game/look";
import { mix, type Pose, poseFor, standing, stepping } from "@/lib/game/shape";
import type { Show } from "@/lib/game/shows";
import { playMusic } from "@/lib/game/sound";
import { beatAt, COUNT_IN, type Cue, type Grade, lastsFor, type Move, moveNames, moves, newScore, type Pace, paces, passBy, planWalk, press, type Score } from "@/lib/game/walk";
import { Button, Chip, TextButton } from "../studio/ui";
import { Figure } from "./figure";
import { onSpot, Stage } from "./stage";

const LEAD = 0.7;
const keys: Record<string, Move> = { " ": "step", ArrowDown: "step", ArrowLeft: "hip", 1: "hip", ArrowUp: "up", 2: "up", ArrowRight: "out", 3: "out" };
const keyNames: Record<Move, string> = { step: "Space", hip: "←", up: "↑", out: "→" };
const order: Move[] = ["hip", "up", "out"];
type Said = { grade: Grade; at: number };
/** Everything about a walk that is under way. It lives outside React, because it changes between frames. */
type Run = { cues: Cue[]; score: Score; began: number; held: { move: Exclude<Move, "step">; at: number } | null; said: Said | null; watching: boolean; stop: () => void };

type Props = { show: Show | null; look: Look; pace: Pace; sound: boolean; onPace: (pace: Pace) => void; onSound: (on: boolean) => void; onDone: (score: Score | null) => void; onBack: () => void };

export function Catwalk({ show, look, pace, sound, onPace, onSound, onDone, onBack }: Props) {
  const run = useRef<Run | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [left, setLeft] = useState(false);
  const calm = useRef(false);

  const halt = useCallback(() => { run.current?.stop(); run.current = null; setNow(null); }, []);
  const start = (watching: boolean) => {
    const cues = planWalk();
    calm.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const music = sound ? playMusic(pace, LEAD) : null;
    run.current = { cues, score: newScore(cues), began: performance.now() + LEAD * 1000, held: null, said: null, watching, stop: () => music?.stop() };
    setLeft(false);
    setNow(-LEAD);
  };
  const going = now !== null;

  const act = useCallback((move: Move) => {
    const at = run.current;
    if (!at || at.watching) return;
    const seconds = (performance.now() - at.began) / 1000;
    if (beatAt(seconds, pace) < COUNT_IN - 0.5) return; // Tapping along to the count-in is free.
    const { score, grade } = press(at.score, at.cues, move, seconds, pace);
    at.score = score;
    if (grade) at.said = { grade, at: seconds };
    if (grade && grade !== "miss" && move !== "step") at.held = { move, at: seconds };
  }, [pace]);

  useEffect(() => {
    if (!going) return;
    let frame = 0;
    const tick = () => {
      const at = run.current;
      if (!at) return;
      const seconds = (performance.now() - at.began) / 1000;
      if (at.watching) {
        for (const [i, cue] of at.cues.entries()) if (at.score.grades[i] === null && beatAt(seconds, pace) >= cue.beat) { at.score = press(at.score, at.cues, cue.move, (cue.beat * 60) / paces[pace].bpm, pace).score; if (cue.move !== "step") at.held = { move: cue.move, at: seconds }; }
      } else {
        const passed = passBy(at.score, at.cues, seconds, pace);
        if (passed !== at.score) { at.score = passed; at.said = { grade: "miss", at: seconds }; }
      }
      if (seconds >= lastsFor(pace)) { const { score, watching } = at; run.current = null; onDone(watching ? null : score); return; }
      setNow(seconds);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const hide = () => { if (document.hidden) { halt(); setLeft(true); } };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") return halt();
      const move = keys[event.key];
      if (!move || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault(); // The page would scroll, or the button in focus would be pressed a second time.
      if (event.type === "keydown" && !event.repeat) act(move);
    };
    document.addEventListener("visibilitychange", hide);
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", hide); removeEventListener("keydown", key); removeEventListener("keyup", key); };
  }, [going, pace, act, halt, onDone]);
  useEffect(() => () => run.current?.stop(), []);

  const at = run.current;
  const beat = now === null ? 0 : beatAt(now, pace);
  const share = Math.max(0, Math.min(1, (beat - COUNT_IN) / 27));
  const far = now === null ? 0.1 : 0.04 + 0.96 * share ** 1.2;
  return (
    <div className="grid items-end gap-x-10 gap-y-3 lg:grid-cols-[auto_minmax(0,1fr)]">
      <h1 tabIndex={-1} className="text-[clamp(30px,4vw,48px)] outline-none lg:col-start-2 lg:self-start">{show ? show.name : "On the catwalk"}</h1>
      <div className="relative overflow-hidden rounded-[14px] bg-black lg:row-span-2 lg:row-start-1 lg:aspect-3/4 lg:h-[min(82svh,860px)]">
        <svg viewBox="0 0 600 800" preserveAspectRatio="xMidYMax slice" aria-hidden className="block h-[min(60svh,760px)] w-full lg:h-full">
          <Stage set={show?.set ?? "gallery"} prefix="walk-set" far={far} flash={at && now !== null && !calm.current ? flashAt(at, now) : -1}><g transform={onSpot(far)}><Figure look={look} pose={poseNow(at, now, beat, calm.current)} prefix="walk-fig" /></g></Stage>
        </svg>
        {going && at && <Lane cues={at.cues} score={at.score} beat={beat} />}
        {going && beat < COUNT_IN && <p aria-hidden className="absolute inset-x-0 top-[22%] max-w-none text-center font-display text-8xl font-bold text-white [text-shadow:0_2px_18px_#000a]">{beat < 0 ? "Ready" : COUNT_IN - Math.floor(beat)}</p>}
        {going && at?.said && now! - at.said.at < 0.5 && <p aria-hidden className="absolute inset-x-0 bottom-[104px] max-w-none text-center font-display text-3xl font-bold text-white [text-shadow:0_2px_12px_#000c]">{{ perfect: "Perfect", good: "Good", miss: "Missed" }[at.said.grade]}</p>}
        {going && at && at.score.run > 3 && <p aria-hidden className="absolute top-3 right-4 font-display text-xl font-bold text-white tabular-nums [text-shadow:0_2px_10px_#000c]">{`${at.score.run} in a row`}</p>}
      </div>
      {going ? (at?.watching ? <div><Button look="quiet" onClick={halt}>Stop</Button></div> : (
        <div>
          <div className="grid grid-cols-3 gap-2 touch-none select-none">
            {order.map((move) => <Tap key={move} move={move} onTap={act} className="bg-card" />)}
            <Tap move="step" onTap={act} className="col-span-3 min-h-20 bg-red lg:min-h-44 text-xl text-plum" />
          </div>
          <div className="mt-1 text-center"><TextButton onClick={halt}>Stop</TextButton></div>
        </div>
      )) : (
        <div className="grid gap-5">
          {left && <p role="status" className="font-semibold">You left the page, so the walk stopped. Start again when you’re ready.</p>}
          <p className="text-lg">Tap Step each time a dot reaches the ring. When a pose comes along, press that pose instead.<span className="hidden text-soft [@media(hover:hover)]:inline">{` On a keyboard: ${[...moves].map((move) => `${keyNames[move]} for ${moveNames[move].toLowerCase()}`).join(", ")}.`}</span></p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div role="group" aria-label="How fast" className="flex gap-1">{(Object.keys(paces) as Pace[]).map((one) => <Chip key={one} on={pace === one} onClick={() => onPace(one)}>{paces[one].name}</Chip>)}</div>
            <Chip on={sound} onClick={() => onSound(!sound)}>Music</Chip>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button look="red" onClick={() => start(false)}>Start walking</Button>
            <Button look="quiet" onClick={() => start(true)}>Just watch</Button>
            <TextButton onClick={onBack}>Change the outfit</TextButton>
          </div>
          <p className="text-soft">{show ? "If you just watch, only the clothes are marked." : "No marks here, so walk as you like."}</p>
        </div>
      )}
    </div>
  );
}

/** Answers on the way down, not on release, because the timing counts. A press without a pointer, such as from a screen reader, comes as a click. */
const Tap = ({ move, onTap, className }: { move: Move; onTap: (move: Move) => void; className: string }) => (
  <button type="button" onPointerDown={() => onTap(move)} onClick={(event) => { if (event.detail === 0) onTap(move); }} className={`min-h-14 rounded-[10px] px-2 font-semibold active:brightness-90 ${className}`}>{moveNames[move]}<span aria-hidden className="ml-2 hidden font-normal opacity-60 [@media(hover:hover)]:inline">{keyNames[move]}</span></button>
);

function poseNow(at: Run | null, now: number | null, beat: number, calm: boolean): Pose {
  if (!at || now === null || beat < COUNT_IN - 1) return standing;
  const walking = beat > COUNT_IN + 27.6 ? standing : stepping(beat);
  let pose = beat < COUNT_IN ? mix(standing, walking, beat - COUNT_IN + 1) : walking;
  if (calm) pose = { ...pose, bob: 0, tilt: 0 };
  if (at.held) {
    const since = now - at.held.at;
    const last = beat > COUNT_IN + 26.5;
    const amount = Math.min(1, since / 0.16) * (last ? 1 : Math.max(0, Math.min(1, (1 - since) / 0.25)));
    if (amount > 0) pose = mix(pose, poseFor(at.held.move), amount * amount * (3 - 2 * amount));
  }
  const missed = at.said?.grade === "miss" ? now - at.said.at : 1;
  return missed < 0.5 && !calm ? { ...pose, tilt: pose.tilt + Math.sin(missed * 25) * 5 * (1 - missed * 2), head: pose.head + 4 * (1 - missed * 2) } : pose;
}
/** Three small camera flashes for a pose, slower than three a second so they can't hurt anyone. */
function flashAt({ held }: Run, now: number) {
  if (!held) return -1;
  const since = now - held.at;
  const n = Math.floor(since / 0.4);
  return n < 3 && since % 0.4 < 0.1 ? (Math.floor(held.at * 10) + n * 5) % 14 : -1;
}

const APART = 92;
const RING = 110;
/** What's coming, moving towards the ring. */
function Lane({ cues, score, beat }: { cues: Cue[]; score: Score; beat: number }) {
  return (
    <svg aria-hidden viewBox="0 0 600 84" preserveAspectRatio="xMinYMid slice" className="absolute inset-x-0 bottom-0 h-21 w-full bg-black/55">
      <path d="M0 42H600" stroke="#fff" strokeOpacity=".25" strokeWidth="2" />
      {cues.map((cue, i) => {
        const x = RING + (cue.beat - beat) * APART;
        const grade = score.grades[i];
        if (x < -80 || x > 760 || (grade && grade !== "miss")) return null;
        return (
          <g key={cue.beat} transform={`translate(${x.toFixed(1)} 42)`} opacity={grade === "miss" ? 0.3 : 1}>
            {cue.move === "step" ? <circle r="15" fill="#fff" /> : <><rect x="-58" y="-23" width="116" height="46" rx="8" fill="#ff4a4a" /><text textAnchor="middle" y="6" fontSize="17" fontWeight="700" fill="#131313">{moveNames[cue.move]}</text></>}
          </g>
        );
      })}
      <circle cx={RING} cy="42" r={24 + Math.max(0, 5 - (((beat % 1) + 1) % 1) * 14)} fill="none" stroke="#fff" strokeWidth="5" />
    </svg>
  );
}
