import type { Move } from "./walk.ts";

/* The figure's measurements, seen from the front, on a sheet 400 wide and 900 high with the middle at 200. Clothes are cut from the same numbers, so they fit every build and pose. */

export type P = readonly [number, number];
export type Arm = readonly [upper: number, lower: number];
/** `lift` is how far each foot is behind and off the ground, left then right on the screen. Angles are in degrees from straight down, outwards. */
export type Pose = { lift: readonly [number, number]; shift: number; bob: number; tilt: number; arms: readonly [Arm, Arm]; head: number; swing: number };

export const standing: Pose = { lift: [0, 0], shift: 0, bob: 0, tilt: 0, arms: [[9, 5], [9, 5]], head: 0, swing: 0 };
const poses: Record<Exclude<Move, "step">, Pose> = {
  hip: { lift: [0, 0.22], shift: -9, bob: 0, tilt: 2, arms: [[10, 6], [42, -52]], head: -3, swing: -6 },
  out: { lift: [0.18, 0], shift: 8, bob: 0, tilt: -2, arms: [[62, 78], [12, 2]], head: 3, swing: 8 },
  up: { lift: [0, 0.18], shift: -8, bob: 0, tilt: 1.5, arms: [[11, 4], [148, 214]], head: 2, swing: -4 },
};
export const poseFor = (move: Exclude<Move, "step">) => poses[move];

const between = (a: number, b: number, t: number) => a + (b - a) * t;
export function mix(a: Pose, b: Pose, t: number): Pose {
  const two = (x: readonly [number, number], y: readonly [number, number]) => [between(x[0], y[0], t), between(x[1], y[1], t)] as const;
  return { lift: two(a.lift, b.lift), shift: between(a.shift, b.shift, t), bob: between(a.bob, b.bob, t), tilt: between(a.tilt, b.tilt, t), arms: [two(a.arms[0], b.arms[0]), two(a.arms[1], b.arms[1])], head: between(a.head, b.head, t), swing: between(a.swing, b.swing, t) };
}
/** One foot lands on every whole beat. The hips go over the leg that carries the weight, and the arms go the other way. */
export function stepping(beat: number): Pose {
  const s = Math.sin(beat * Math.PI);
  const c = Math.cos(beat * Math.PI);
  return { lift: [Math.max(0, s), Math.max(0, -s)], shift: s * 9, bob: -Math.abs(c) * 5, tilt: s * -1.6, arms: [[9 + c * 6, 4 + c * 9], [9 - c * 6, 4 - c * 9]], head: s * 0.8, swing: s * -13 };
}

export type Frame = { shoulder: number; chest: number; waist: number; hip: number; leg: number; arm: number };
export const frameOf = (build: number): Frame => ({ shoulder: 60 * (1 + (build - 1) * 0.55), chest: 47 * build, waist: 36 * (1 + (build - 1) * 1.25), hip: 52 * (1 + (build - 1) * 1.1), leg: 1 + (build - 1) * 0.9, arm: 1 + (build - 1) * 0.9 });

const ease = (t: number) => t * t * (3 - 2 * t);
/** Half the body's width at a height. */
export function halfAt(frame: Frame, y: number) {
  const stops: P[] = [[186, frame.shoulder], [238, frame.chest], [330, frame.waist], [412, frame.hip], [450, frame.hip]];
  if (y <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (y <= stops[i][0]) return between(stops[i - 1][1], stops[i][1], ease((y - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0])));
  return stops[stops.length - 1][1];
}

const round = (n: number) => Math.round(n * 10) / 10;
/** A closed outline. Always the same way round, so outlines that overlap in one path add up instead of cutting holes. */
export function outline(points: P[]) {
  const area = points.reduce((all, [x, y], i) => { const [a, b] = points[(i + 1) % points.length]; return all + x * b - a * y; }, 0);
  return `M${(area < 0 ? [...points].reverse() : points).map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}Z`;
}
export const line = (points: P[]) => `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}`;
/** Both sides from the right one, which runs from top to bottom. */
export const mirrored = (right: P[]) => outline([...right, ...right.map(([x, y]): P => [400 - x, y]).reverse()]);
/** Points along a side from one height to another. */
export function side(from: number, to: number, half: (y: number) => number): P[] {
  const steps = Math.max(1, Math.round((to - from) / 11));
  return Array.from({ length: steps + 1 }, (_, i) => { const y = between(from, to, i / steps); return [200 + half(y), y] as const; });
}

const lerp = (a: P, b: P, t: number): P => [between(a[0], b[0], t), between(a[1], b[1], t)];
/** Three joints as a line with a soft bend, up to a share of its length. */
export function bend([a, b, c]: readonly [P, P, P], until = 1): P[] {
  const [into, out] = [lerp(b, a, 0.22), lerp(b, c, 0.22)];
  const all: P[] = [...[0, 0.33, 0.66].map((t) => lerp(a, into, t)), ...[0, 0.25, 0.5, 0.75].map((t) => lerp(lerp(into, b, t), lerp(b, out, t), t)), ...[0, 0.25, 0.5, 0.75, 1].map((t) => lerp(out, c, t))];
  const lengths = all.map((p, i) => (i ? Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) : 0));
  const wanted = lengths.reduce((x, y) => x + y, 0) * until;
  const kept: P[] = [all[0]];
  let gone = 0;
  for (let i = 1; i < all.length; i++) {
    if (gone + lengths[i] >= wanted) { kept.push(lerp(all[i - 1], all[i], lengths[i] ? (wanted - gone) / lengths[i] : 0)); break; }
    gone += lengths[i];
    kept.push(all[i]);
  }
  // Longer than the limb: carry on the way it was going.
  if (until > 1) { const [p, q] = [all[all.length - 2], all[all.length - 1]]; const far = wanted / until; const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; kept.push([q[0] + ((q[0] - p[0]) / len) * far * (until - 1), q[1] + ((q[1] - p[1]) / len) * far * (until - 1)]); }
  return kept;
}
/** An outline around a line, with half its width at the start, middle and end. */
export function limb(path: P[], widths: readonly [number, number][]) {
  const last = path.length - 1;
  const at = (t: number) => { for (let i = 1; i < widths.length; i++) if (t <= widths[i][0]) return between(widths[i - 1][1], widths[i][1], ease((t - widths[i - 1][0]) / (widths[i][0] - widths[i - 1][0]))); return widths[widths.length - 1][1]; };
  const edge = (way: 1 | -1) => path.map(([x, y], i): P => {
    const [[ax, ay], [bx, by]] = [path[Math.max(0, i - 1)], path[Math.min(last, i + 1)]];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const w = at(i / last) * way;
    return [x - ((by - ay) / len) * w, y + ((bx - ax) / len) * w];
  });
  return outline([...edge(1), ...edge(-1).reverse()]);
}

const [THIGH, SHIN, UPPER, LOWER] = [200, 192, 122, 112];
/** Hip, knee and ankle. A foot that is behind looks higher and its shin shorter. */
export function legOf(pose: Pose, frame: Frame, which: 0 | 1): readonly [P, P, P] {
  const way = which ? 1 : -1;
  const lift = pose.lift[which];
  const hip: P = [200 + pose.shift + way * frame.hip * 0.5, 420 + pose.bob];
  const foot = 200 + way * (17 + 5 * frame.leg) - pose.shift * 0.15;
  const knee: P = [between(hip[0], foot, 0.52) + lift * -way * 3, 420 + THIGH - lift * 12];
  return [hip, knee, [foot + lift * way * 7, knee[1] + SHIN * (1 - lift * 0.42)]];
}
export function armOf(pose: Pose, frame: Frame, which: 0 | 1): readonly [P, P, P] {
  const way = which ? 1 : -1;
  const go = ([x, y]: P, angle: number, length: number): P => { const a = (angle * Math.PI) / 180; return [x + way * Math.sin(a) * length, y + Math.cos(a) * length]; };
  const [upper, lower] = pose.arms[which];
  const shoulder: P = [200 + way * (frame.shoulder - 11), 199];
  const elbow = go(shoulder, upper, UPPER);
  return [shoulder, elbow, go(elbow, lower, LOWER)];
}
