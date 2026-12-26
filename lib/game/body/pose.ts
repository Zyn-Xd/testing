import type { Move } from "../walk.ts";

/* How the model stands and walks. A pose says where the hips and feet are and which way the arms point. `solve.ts` works out the rest. Left is the model's own left, which is +x. */

export type V3 = readonly [number, number, number];
/** Directions of the upper arm, forearm and hand, with x pointing away from the body. `hip` is how firmly the hand rests on the hip, 0 to 1. */
export type Arm = { upper: V3; lower: V3; hand: V3; hip: number };
/** `x` is out from the middle, `z` along the floor, `up` off the floor. `pitch` over 0 lifts the heel, under 0 the toes. */
export type Foot = { x: number; z: number; up: number; pitch: number; turn: number };
export type Pose = { hips: { x: number; z: number; down: number; turn: number; roll: number; lean: number }; chest: { turn: number; roll: number; lean: number }; head: { turn: number; roll: number; lean: number }; arms: readonly [left: Arm, right: Arm]; feet: readonly [left: Foot, right: Foot] };

const relaxed: Arm = { upper: [0.13, -1, -0.04], lower: [0.05, -1, 0.17], hand: [-0.03, -1, 0.12], hip: 0 };
const onHip: Arm = { upper: [0.78, -0.62, -0.3], lower: [-0.75, -0.6, 0.3], hand: [-0.4, -0.7, 0.55], hip: 1 };
export const standing: Pose = {
  hips: { x: 0.018, z: 0, down: 0.012, turn: 0.05, roll: 0.05, lean: 0 }, chest: { turn: -0.04, roll: -0.05, lean: -0.02 }, head: { turn: 0.03, roll: 0.02, lean: 0 },
  arms: [relaxed, relaxed], feet: [{ x: 0.075, z: -0.02, up: 0, pitch: 0, turn: 0.16 }, { x: 0.085, z: 0.075, up: 0, pitch: 0, turn: 0.26 }],
};

const poses: Record<Exclude<Move, "step">, Pose> = {
  hip: { ...standing, hips: { x: 0.05, z: 0, down: 0.02, turn: -0.12, roll: 0.12, lean: 0 }, chest: { turn: 0.16, roll: -0.12, lean: -0.05 }, head: { turn: -0.12, roll: 0.05, lean: -0.02 }, arms: [onHip, { ...relaxed, upper: [0.2, -1, -0.12] }], feet: [{ x: 0.07, z: -0.03, up: 0, pitch: 0, turn: 0.15 }, { x: 0.12, z: 0.13, up: 0, pitch: 0.12, turn: 0.42 }] },
  out: { ...standing, hips: { x: -0.045, z: 0, down: 0.02, turn: 0.22, roll: -0.1, lean: 0 }, chest: { turn: -0.12, roll: 0.09, lean: -0.05 }, head: { turn: 0.3, roll: -0.04, lean: -0.03 }, arms: [{ upper: [0.92, -0.5, 0.1], lower: [0.95, -0.05, 0.35], hand: [0.95, 0.12, 0.3], hip: 0 }, { ...relaxed, upper: [0.22, -1, -0.1] }], feet: [{ x: 0.13, z: 0.12, up: 0, pitch: 0.14, turn: 0.4 }, { x: 0.07, z: -0.03, up: 0, pitch: 0, turn: 0.12 }] },
  up: { ...standing, hips: { x: 0.05, z: 0, down: 0.02, turn: -0.18, roll: 0.13, lean: 0.02 }, chest: { turn: 0.12, roll: -0.15, lean: -0.1 }, head: { turn: -0.2, roll: -0.06, lean: -0.08 }, arms: [{ upper: [0.55, 1, 0.12], lower: [-0.6, 0.72, 0.1], hand: [-0.8, 0.1, 0.15], hip: 0 }, onHip], feet: [{ x: 0.07, z: -0.02, up: 0, pitch: 0, turn: 0.12 }, { x: 0.13, z: 0.12, up: 0, pitch: 0.16, turn: 0.45 }] },
};
export const poseFor = (move: Exclude<Move, "step">) => poses[move];

const between = (a: number, b: number, t: number) => a + (b - a) * t;
const mixAll = <T extends object>(a: T, b: T, t: number): T => {
  const out = (Array.isArray(a) ? [] : {}) as T;
  for (const key of Object.keys(a) as (keyof T)[]) out[key] = (typeof a[key] === "number" ? between(a[key] as number, b[key] as number, t) : mixAll(a[key] as object, b[key] as object, t)) as T[keyof T];
  return out;
};
/** `upperOnly` leaves the hips and feet to the first pose, for posing without breaking step. */
export function mix(a: Pose, b: Pose, t: number, upperOnly = false): Pose {
  if (t <= 0) return a;
  const all = mixAll(a, b, Math.min(1, t));
  return upperOnly ? { ...all, hips: a.hips, feet: a.feet } : all;
}

/** Waiting in the dressing room: breathing, and now and then a change of weight. */
export function idle(seconds: number): Pose {
  const breath = Math.sin(seconds * 1.7);
  const at = seconds % 13;
  const shift = smooth((at - 5) / 1.1) * (1 - smooth((at - 10.5) / 1.1));
  const pose = mix(standing, poses.hip, shift);
  return { ...pose, chest: { ...pose.chest, lean: pose.chest.lean - breath * 0.008 }, head: { ...pose.head, turn: pose.head.turn + Math.sin(seconds * 0.45) * 0.09, lean: pose.head.lean + breath * 0.006 } };
}

export const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
export const STEP = 0.6;
const DOWN_FOR = 1.22; // Beats a foot stays on the floor. The two overlap a little, or it would be a run.
const AHEAD = 0.46;
/** One foot at a moment of the walk. It lands on every second whole beat, `side` 0 on the even ones. */
function footAt(beat: number, side: 0 | 1): Foot {
  const landed = Math.floor((beat - side) / 2) * 2 + side;
  const since = beat - landed;
  const from = (landed + AHEAD) * STEP;
  const base = { x: 0.032, turn: 0.1 };
  if (since <= DOWN_FOR) {
    const heel = since < 0.16 ? -0.2 * (1 - since / 0.16) : since > 0.6 ? 0.62 * smooth((since - 0.6) / (DOWN_FOR - 0.6)) : 0;
    return { ...base, z: from, up: 0, pitch: heel };
  }
  const t = (since - DOWN_FOR) / (2 - DOWN_FOR);
  return { ...base, x: base.x + 0.03 * Math.sin(t * Math.PI), z: from + 2 * STEP * (t * t * (3 - 2 * t) * 0.8 + t * 0.2), up: 0.045 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (t < 0.91 ? 1 : 0), pitch: between(0.62, -0.2, smooth(t * 1.15)) };
}
/** Walking, with a foot landing on every whole beat. */
export function stepping(beat: number): Pose {
  const s = Math.sin((beat - 0.1) * Math.PI); // Over 0 while the left foot carries the weight.
  const c = Math.cos(beat * Math.PI);
  const arm = (way: 1 | -1): Arm => { const swing = -c * way * 0.36; return { upper: [0.14, -1, swing - 0.05], lower: [0.03, -1, swing * 1.25 + 0.2], hand: [-0.06, -1, swing * 1.1 + 0.12], hip: 0 }; };
  return {
    hips: { x: s * 0.03, z: beat * STEP, down: 0.022 + 0.014 * Math.cos(beat * 2 * Math.PI), turn: -c * 0.17, roll: s * 0.1, lean: 0.02 },
    chest: { turn: c * 0.15, roll: -s * 0.06, lean: -0.04 }, head: { turn: 0, roll: s * 0.012, lean: 0.01 },
    arms: [arm(1), arm(-1)], feet: [footAt(beat, 0), footAt(beat, 1)],
  };
}
/** The standing pose moved along the floor, for mixing with a walk. */
export const standingAt = (pose: Pose, z: number): Pose => ({ ...pose, hips: { ...pose.hips, z: pose.hips.z + z }, feet: [{ ...pose.feet[0], z: pose.feet[0].z + z }, { ...pose.feet[1], z: pose.feet[1].z + z }] });
