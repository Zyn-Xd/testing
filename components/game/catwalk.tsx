"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Look } from "@/lib/game/look";
import { mix, type Pose, poseFor, smooth, standing, standingAt, STEP, stepping } from "@/lib/game/body/pose";
import type { Show } from "@/lib/game/shows";
import type { Theatre } from "@/lib/game/stage/theatre";
import type { Shot } from "@/lib/game/stage/views";
import { playMusic } from "@/lib/game/sound";
import { beatAt, COUNT_IN, type Cue, type Grade, lastsFor, type Move, moveNames, moves, newScore, type Pace, paces, passBy, planWalk, press, type Score } from "@/lib/game/walk";
import { Button, Chip, TextButton } from "../studio/ui";
import { Live } from "./live";

const LEAD = 0.7;
const keys: Record<string, Move> = { " ": "step", ArrowDown: "step", ArrowLeft: "hip", 1: "hip", ArrowUp: "up", 2: "up", ArrowRight: "out", 3: "out" };
const keyNames: Record<Move, string> = { step: "Space", hip: "←", up: "↑", out: "→" };
const order: Move[] = ["hip", "up", "out"];
type Said = { grade: Grade; at: number };
/** Everything about a walk that is under way. It lives outside React, because it changes between frames. */
type Run = { cues: Cue[]; score: Score; began: number; held: { move: Exclude<Move, "step">; at: number } | null; said: Said | null; watching: boolean; calm: boolean; flashes: number; camera: number; stop: () => void };

type Props = { show: Show | null; look: Look; pace: Pace; sound: boolean; onPace: (pace: Pace) => void; onSound: (on: boolean) => void; onDone: (score: Score | null) => void; onBack: () => void };

export function Catwalk({ show, look, pace, sound, onPace, onSound, onDone, onBack }: Props) {
  const run = useRef<Run | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [left, setLeft] = useState(false);
  const [stage, setStage] = useState<Theatre | null>(null);
  const [ready, setReady] = useState(false);

  const halt = useCallback(() => { run.current?.stop(); run.current = null; setNow(null); }, []);
  const start = (watching: boolean) => {
    const cues = planWalk();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const music = sound ? playMusic(pace, LEAD) : null;
    run.current = { cues, score: newScore(cues), began: performance.now() + LEAD * 1000, held: null, said: null, watching, calm, flashes: 0, camera: -1, stop: () => music?.stop() };
    setLeft(false);
    setNow(-LEAD);
  };
  const going = now !== null;
  // Before the walk they wait behind the opening, seen from the end of the catwalk.
  useEffect(() => { if (!stage || going) return; stage.face(); stage.pose(standingAt(standing, START)); stage.look(waiting, true); }, [stage, going, ready, look]);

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
      if (stage) film(stage, at, seconds, beatAt(seconds, pace));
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
  }, [going, pace, stage, act, halt, onDone]);
  useEffect(() => () => run.current?.stop(), []);

  const at = run.current;
  const beat = now === null ? 0 : beatAt(now, pace);
  return (
    <div className="grid items-end gap-x-10 gap-y-3 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className="lg:col-start-2 lg:self-start"><h1 tabIndex={-1} className="text-[clamp(30px,4vw,48px)] outline-none">{show ? show.name : "On the catwalk"}</h1>{show && <p className="mt-3 text-lg max-lg:hidden"><b className="font-semibold">{show.client}: </b>{show.ask}</p>}</div>
      <Live look={look} set={show?.set ?? "gallery"} label="The catwalk, with your model on it" onStage={(found) => { setStage(found); setReady(true); }} className="h-[min(60svh,760px)] rounded-[14px] max-sm:-mx-5 max-sm:rounded-none lg:row-span-2 lg:row-start-1 lg:aspect-4/5 lg:h-[min(82svh,860px)]">
        {going && at && !at.watching && <Lane cues={at.cues} score={at.score} beat={beat} />}
        {going && beat < COUNT_IN && <p aria-hidden className="absolute inset-x-0 top-[22%] max-w-none text-center font-display text-8xl font-bold text-white [text-shadow:0_2px_18px_#000a]">{beat < 0 ? "Ready" : COUNT_IN - Math.floor(beat)}</p>}
        {going && at?.said && now! - at.said.at < 0.5 && <p aria-hidden className="absolute inset-x-0 bottom-[104px] max-w-none text-center font-display text-3xl font-bold text-white [text-shadow:0_2px_12px_#000c]">{{ perfect: "Perfect", good: "Good", miss: "Missed" }[at.said.grade]}</p>}
        {going && at && !at.watching && at.score.run > 3 && <p aria-hidden className="absolute top-3 right-4 font-display text-xl font-bold text-white tabular-nums [text-shadow:0_2px_10px_#000c]">{`${at.score.run} in a row`}</p>}
      </Live>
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
            <Button look="red" disabled={!ready} onClick={() => start(false)}>Start walking</Button>
            <Button look="quiet" disabled={!ready} onClick={() => start(true)}>Just watch</Button>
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

const END = COUNT_IN + 28; // The beat they stop on, at the front.
const START = -28 * STEP;
const waiting: Shot = { from: [0.7, 1.25, START + 7.4], at: [0, 1.3, START], fov: 27 };

function poseNow({ held, said, calm }: Run, now: number, beat: number): Pose {
  const walking = stepping(Math.min(beat, END));
  const along = standingAt(walking, -END * STEP);
  const since = held ? now - held.at : 9;
  const last = beat > END - 1.5;
  const amount = held ? smooth(since / 0.2) * (last ? 1 : smooth((1.05 - since) / 0.35)) : 0;
  let pose = beat < COUNT_IN ? mix(standingAt(standing, START), along, beat - COUNT_IN + 1) : along;
  // On the way they pose from the waist up and keep walking. At the front they stop for it.
  if (held && amount > 0 && !last) pose = mix(pose, poseFor(held.move), amount, true);
  if (beat > END - 0.6) pose = mix(pose, held && last ? poseFor(held.move) : standing, smooth((beat - END + 0.6) / 0.9));
  const missed = said?.grade === "miss" ? now - said.at : 1;
  if (missed < 0.5 && !calm) pose = { ...pose, chest: { ...pose.chest, roll: pose.chest.roll + Math.sin(missed * 25) * 0.1 * (1 - missed * 2) }, head: { ...pose.head, lean: pose.head.lean + 0.16 * (1 - missed * 2) } };
  return pose;
}
/** Shots for watching, cut on the beat. Each is given where the model is. */
const cuts: ((z: number) => Shot)[] = [
  (z) => ({ from: [0.6, 1.2, z + 5.8], at: [0, 0.95, z], fov: 22 }),
  (z) => ({ from: [1.15, 0.5, z + 3.4], at: [0, 0.95, z], fov: 34 }),
  (z) => ({ from: [0.25, 1.62, z + 3], at: [0, 1.5, z], fov: 16 }),
  (z) => ({ from: [-1.9, 1.15, z + 3.2], at: [0, 0.95, z], fov: 34 }),
  (z) => ({ from: [-0.7, 0.35, z + 3.3], at: [0, 0.32, z], fov: 20 }),
];
/** One frame of the walk: the pose, the camera and the audience's flashes. */
function film(stage: Theatre, at: Run, now: number, beat: number) {
  const pose = poseNow(at, now, beat);
  const { z } = pose.hips;
  stage.pose(pose, at.calm ? 0 : Math.sin(beat * Math.PI) * 0.12);
  const cut = at.watching && !at.calm && beat < END - 4 ? Math.floor(Math.max(0, beat - COUNT_IN) / 4) % cuts.length : 0;
  stage.look(cuts[cut](z), cut !== at.camera && at.camera >= 0 && at.watching);
  at.camera = cut;
  if (!at.held || at.calm) return;
  // Three flashes for a pose, slower than three a second so they can't hurt anyone.
  const flash = Math.floor((now - at.held.at) / 0.4);
  const id = Math.round(at.held.at * 1000) + flash;
  if (flash >= 0 && flash < 3 && at.flashes !== id) { at.flashes = id; stage.snap(Math.floor(at.held.at * 10) + flash * 5, z); }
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
