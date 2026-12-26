import { type Body, SKIN } from "./shape.ts";
import type { List, Pack } from "./pack.ts";

/* Fitting a garment to a body. Every point of a garment is tied to three points of the body and a distance from them, so one garment fits every model and build, and bends where they bend. */

export type ClothFile = Pack<{ scale: [number, number, number][]; unit?: number }>;
export type Mesh = { points: Float32Array; normals: Float32Array; uv: Float32Array; index: Uint16Array | Uint32Array; joints: Uint16Array; weights: Float32Array };

/** Smooth normals, worked out before points are split along the seams of the texture, so no seam shows. */
export function normalsOf(at: Float32Array, src: List, index: List) {
  const out = new Float32Array(at.length);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [src[index[t]] * 3, src[index[t + 1]] * 3, src[index[t + 2]] * 3];
    const [ux, uy, uz, vx, vy, vz] = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2], at[c] - at[a], at[c + 1] - at[a + 1], at[c + 2] - at[a + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) { out[i] += x; out[i + 1] += y; out[i + 2] += z; }
  }
  for (let i = 0; i < out.length; i += 3) { const far = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= far; out[i + 1] /= far; out[i + 2] /= far; }
  return out;
}

export type Fitted = { at: Float32Array; ref: List; share: Float32Array };
export function fitCloth(file: ClothFile, body: Body): Fitted {
  const [ref, shares, off] = [file.list("ref"), file.list("share"), file.list("off")];
  const count = ref.length / 3;
  const size = file.scale.map(([a, b, was], axis) => (a === b ? 0.1 : Math.abs(body.points[a * 3 + axis] - body.points[b * 3 + axis]) / was));
  const at = new Float32Array(count * 3);
  const share = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [p, q] = [shares[i * 2] / 8192, shares[i * 2 + 1] / 8192];
    share.set([p, q, 1 - p - q], i * 3);
    for (let k = 0; k < 3; k++) at[i * 3 + k] = body.points[ref[i * 3] * 3 + k] * p + body.points[ref[i * 3 + 1] * 3 + k] * q + body.points[ref[i * 3 + 2] * 3 + k] * (1 - p - q) + (off[i * 3 + k] / (file.unit ?? 8192)) * size[k];
  }
  return { at, ref, share };
}

/** Bit by bit: which points of the body something covers. */
export const covers = (list: List | undefined, point: number) => list !== undefined && (list[point >> 3] & (1 << (point & 7))) !== 0;

const expand = (from: Float32Array, src: List, by: number) => { const out = new Float32Array(src.length * by); for (let i = 0; i < src.length; i++) for (let k = 0; k < by; k++) out[i * by + k] = from[src[i] * by + k]; return out; };
const uvs = (list: List) => Float32Array.from(list, (n) => n / 65535);
const keepSmall = (list: number[], count: number) => (count > 65535 ? new Uint32Array(list) : new Uint16Array(list));

/** What hides parts of something underneath: `deep` well inside the outer piece, `edge` anywhere under it. */
export type Over = { deep: List; edge: List; hem?: number; tuck?: number };
const TUCK = 0.009;
const MIDDLE = 0.02; // How far forward the middle of the chest is.

/** How low a skirt or coat hangs. A dipped hem counts from near its highest part, so nothing it leaves bare is ever missing. */
export function hemOf(file: ClothFile, body: Body) {
  const { at } = fitCloth(file, body);
  const low = new Float32Array(24).fill(9);
  for (let i = 0; i < at.length; i += 3) { const way = Math.floor(((Math.atan2(at[i], at[i + 2] - MIDDLE) / Math.PI + 1) / 2) * 23.99); low[way] = Math.min(low[way], at[i + 1]); }
  return low.sort()[17];
}
/** Which points of the body something hides for good. Under a skirt that's the legs too, or a knee would come through the front of it. */
function hidden({ deep, hem }: Over, body: Body) {
  if (hem === undefined) return (point: number) => covers(deep, point);
  const from = body.bones.find(({ name }) => name === "upperleg01.L")!.at[1] - 0.02;
  return (point: number) => { const y = body.points[point * 3 + 1]; return covers(deep, point) || (y < from && y > hem + 0.035 && Math.abs(body.points[point * 3]) < 0.3); };
}

/** How far something is pressed in by what's over it. Each layer adds its own, so what's under two stays under both. */
const pressOf = (over: Over[], isUnder: (list: List) => boolean) => over.reduce((sum, { edge, tuck = TUCK }) => sum + (isUnder(edge) ? tuck : 0), 0);

export function bodyMesh(body: Body, over: Over[]): Mesh {
  const [src, index, joint, weight] = [body.file.list("src"), body.file.list("index"), body.file.list("joint"), body.file.list("weight")];
  const normals = normalsOf(body.points, src, index);
  const at = body.points.slice(0, SKIN * 3);
  const hides = over.map((one) => hidden(one, body));
  for (let i = 0; i < SKIN; i++) { const press = pressOf(over, (list) => covers(list, i)); if (press) for (let k = 0; k < 3; k++) at[i * 3 + k] -= normals[i * 3 + k] * press; }
  const gone = Uint8Array.from({ length: SKIN }, (_, i) => (hides.some((hide) => hide(i)) ? 1 : 0));
  const left: number[] = [];
  for (let t = 0; t < index.length; t += 3) if (!(gone[src[index[t]]] && gone[src[index[t + 1]]] && gone[src[index[t + 2]]])) left.push(index[t], index[t + 1], index[t + 2]);
  const weights = Float32Array.from(weight, (n) => n / 255);
  return { points: expand(at, src, 3), normals: expand(normals, src, 3), uv: uvs(body.file.list("uv")), index: keepSmall(left, src.length), joints: Uint16Array.from(expand(Float32Array.from(joint), src, 4)), weights: expand(weights, src, 4) };
}

type Legs = { pairs: [left: number, right: number][]; partner: Map<number, number>; hips: number; knee: number };
function legBones({ bones }: Body): Legs {
  const id = (name: string) => bones.findIndex((bone) => bone.name === name);
  const pairs = ["upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot", "toe1-1"].map((name): [number, number] => [id(`${name}.L`), id(`${name}.R`)]);
  // Cloth near a foot follows the shin. Turning with the foot would flip the hem up.
  const shin = pairs[3];
  return { pairs: pairs.map((pair, i) => (i > 3 ? shin : pair)), partner: new Map(pairs.flatMap(([l, r], i) => [[l, i], [r, i]] as [number, number][])), hips: id("root"), knee: bones[id("lowerleg01.L")].at[1] };
}
/** Shares what the legs do across the front and back of a skirt, smoothly from one side to the other. */
function hang(mix: Map<number, number>, x: number, y: number, { pairs, partner, hips, knee }: Legs) {
  const shin = Math.max(0, Math.min(1, (knee + 0.14 - y) / 0.28)) * 0.8;
  const wide = 0.13 + shin * 0.12; // A full hem swings as one, so the change from side to side is slower there.
  const t = Math.max(0, Math.min(1, (x / wide + 1) / 2));
  const left = t * t * (3 - 2 * t);
  let weight = 0;
  for (const [bone, own] of [...mix]) if (partner.has(bone)) { weight += own; mix.delete(bone); }
  if (!weight) return;
  // Only the height decides how much is thigh and how much is shin, so two neighbours never part and tear the hem.
  const add = (to: number, w: number) => mix.set(to, (mix.get(to) ?? 0) + w);
  // The hips let go before the shins take hold. A point can follow four bones at most, and a fifth would leave a crease down the middle.
  const top = 0.24 * Math.max(0, Math.min(1, (y - knee - 0.14) / 0.12));
  add(hips, weight * top);
  for (const [pair, part] of [[1, 1 - shin], [2, shin]] as const) { add(pairs[pair][0], weight * (1 - top) * part * left); add(pairs[pair][1], weight * (1 - top) * part * (1 - left)); }
}

/** `press` picks points that something holds down flat, such as hair under a hat. `out` moves a piece away from the body, to go over a thick coat. `flows` is for skirts and long coats, which hang between the legs instead of splitting to follow each. */
export function clothMesh(file: ClothFile, body: Body, over: Over[] = [], press?: (point: number) => boolean, out = 0, flows = false): Mesh {
  const { at, ref, share } = fitCloth(file, body);
  const [src, index, joint, weight] = [file.list("src"), file.list("index"), body.file.list("joint"), body.file.list("weight")];
  const count = at.length / 3;
  if (press) for (let i = 0; i < count; i++) if ([0, 1, 2].some((c) => press(ref[i * 3 + c]))) for (let k = 0; k < 3; k++) {
    const skin = [0, 1, 2].reduce((sum, c) => sum + body.points[ref[i * 3 + c] * 3 + k] * share[i * 3 + c], 0);
    at[i * 3 + k] = skin + (at[i * 3 + k] - skin) * 0.22;
  }
  if (out) for (let i = 0; i < at.length; i += 3) { const far = Math.hypot(at[i], at[i + 2] - MIDDLE) || 1; at[i] += (at[i] / far) * out; at[i + 2] += ((at[i + 2] - MIDDLE) / far) * out; }
  const normals = normalsOf(at, src, index);
  const legs = flows ? legBones(body) : null;
  const hides = over.map((one) => hidden(one, body));
  const joints = new Float32Array(count * 4);
  const weights = new Float32Array(count * 4);
  const gone = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    // The bones of its three points, mixed as the points are, and then the strongest four.
    const mix = new Map<number, number>();
    for (let c = 0; c < 3; c++) { const [p, s] = [ref[i * 3 + c], Math.max(0, share[i * 3 + c])]; for (let k = 0; k < 4; k++) if (weight[p * 4 + k]) mix.set(joint[p * 4 + k], (mix.get(joint[p * 4 + k]) ?? 0) + weight[p * 4 + k] * s); }
    if (flows) hang(mix, at[i * 3], at[i * 3 + 1], legs!);
    const best = [...mix].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = best.reduce((all, [, w]) => all + w, 0) || 1;
    best.forEach(([j, w], k) => { joints[i * 4 + k] = j; weights[i * 4 + k] = w / sum; });
    if (!over.length) continue;
    const under = (test: (point: number) => boolean) => [0, 1, 2].every((c) => share[i * 3 + c] < 0.02 || test(ref[i * 3 + c]));
    gone[i] = hides.some(under) ? 1 : 0;
    const press = pressOf(over, (list) => under((point) => covers(list, point)));
    if (press) for (let k = 0; k < 3; k++) at[i * 3 + k] -= normals[i * 3 + k] * press;
  }
  const left: number[] = [];
  for (let t = 0; t < index.length; t += 3) if (!(gone[src[index[t]]] && gone[src[index[t + 1]]] && gone[src[index[t + 2]]])) left.push(index[t], index[t + 1], index[t + 2]);
  return { points: expand(at, src, 3), normals: expand(normals, src, 3), uv: uvs(file.list("uv")), index: keepSmall(left, src.length), joints: Uint16Array.from(expand(joints, src, 4)), weights: expand(weights, src, 4) };
}
