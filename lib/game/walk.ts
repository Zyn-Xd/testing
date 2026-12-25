import { MOST_WALK } from "./judge.ts";

/* Walking to a beat. All sums, so the timing can be tested without a screen. */

export const moves = ["step", "hip", "out", "up"] as const;
export type Move = (typeof moves)[number];
export const moveNames: Record<Move, string> = { step: "Step", hip: "Hand on hip", out: "Arm out", up: "Arm up" };

export const paces = { calm: { name: "Calm", bpm: 84, room: 1.45 }, steady: { name: "Steady", bpm: 104, room: 1.1 }, quick: { name: "Quick", bpm: 126, room: 0.95 } } as const;
export type Pace = keyof typeof paces;

export type Cue = { beat: number; move: Move };
export const COUNT_IN = 4;
const LENGTH = 28;
/** A pose lands on these beats, and the one after is for holding it. */
const POSES = [8, 16, 22, 27];

export function planWalk(random: () => number = Math.random): Cue[] {
  const cues: Cue[] = [];
  let last: Move = "step";
  for (let beat = 0; beat < LENGTH; beat++) {
    if (POSES.includes(beat - 1)) continue;
    let move: Move = "step";
    if (POSES.includes(beat)) {
      const others = moves.filter((one) => one !== "step" && one !== last);
      move = last = others[Math.floor(random() * others.length)];
    }
    cues.push({ beat: beat + COUNT_IN, move });
  }
  return cues;
}

export type Grade = "perfect" | "good" | "miss";
const PERFECT = 0.085;
const GOOD = 0.19;
/** Each cue is answered once. Pressing when nothing is due costs a little, so hammering the button doesn't pay. */
export type Score = { grades: (Grade | null)[]; stray: number; run: number; best: number };
export const newScore = (cues: Cue[]): Score => ({ grades: cues.map(() => null), stray: 0, run: 0, best: 0 });

const secondsAt = (beat: number, pace: Pace) => (beat * 60) / paces[pace].bpm;
export const beatAt = (seconds: number, pace: Pace) => (seconds * paces[pace].bpm) / 60;
export const lastsFor = (pace: Pace) => secondsAt(COUNT_IN + LENGTH + 1.5, pace);

const set = (score: Score, i: number, grade: Grade): Score => {
  const run = grade === "miss" ? 0 : score.run + 1;
  return { ...score, grades: score.grades.map((now, at) => (at === i ? grade : now)), run, best: Math.max(score.best, run) };
};
export function press(score: Score, cues: Cue[], move: Move, seconds: number, pace: Pace): { score: Score; grade: Grade | null } {
  const { room } = paces[pace];
  const near = cues.map((cue, i) => ({ i, cue, off: Math.abs(secondsAt(cue.beat, pace) - seconds) })).filter(({ i, off }) => score.grades[i] === null && off <= GOOD * room).sort((a, b) => a.off - b.off)[0];
  if (!near) return { score: { ...score, stray: score.stray + 1, run: 0 }, grade: null };
  const grade = near.cue.move !== move ? "miss" : near.off <= PERFECT * room ? "perfect" : "good";
  return { score: set(score, near.i, grade), grade };
}
/** Counts what went by without an answer as missed. The same score comes back when nothing did. */
export function passBy(score: Score, cues: Cue[], seconds: number, pace: Pace): Score {
  let now = score;
  cues.forEach((cue, i) => { if (now.grades[i] === null && seconds - secondsAt(cue.beat, pace) > GOOD * paces[pace].room) now = set(now, i, "miss"); });
  return now;
}
export function walkPoints({ grades, stray }: Score) {
  const got = grades.reduce((all, grade) => all + (grade === "perfect" ? 1 : grade === "good" ? 0.7 : 0), 0) - stray * 0.25;
  return Math.max(0, Math.round((got / Math.max(1, grades.length)) * MOST_WALK));
}
export const countOf = ({ grades }: Score, grade: Grade) => grades.filter((one) => one === grade).length;
