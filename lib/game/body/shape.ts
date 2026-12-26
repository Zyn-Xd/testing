import { getPack, type List, type Pack, points } from "./pack.ts";

/* One model's body: where every point is, and the bones inside it. Lengths are in metres, with the floor at nought and the model facing along z. */

export type BodyFile = Pack<{ unit: number; count: number; bones: [name: string, parent: number, head: number[], tail: number[]][] }>;
export type Bone = { name: string; parent: number; at: Float32Array; end: Float32Array };
export type Body = { points: Float32Array; bones: Bone[]; file: BodyFile; height: number };

/** How much of the lighter or heavier shape each build takes. */
export const buildMix = [[1, 0], [0, 0], [0, 0.34], [0, 0.72]] as const;
/** The points of the skin itself. After these come unseen ones that clothes hang from. */
export const SKIN = 13380;
const TENTH = 0.1; // The files are in tenths of a metre.

function middle(at: Float32Array, of: readonly number[]) {
  const out = new Float32Array(3);
  for (const i of of) for (let k = 0; k < 3; k++) out[k] += at[i * 3 + k] / of.length;
  return out;
}

export async function makeBody(model: string, sex: "f" | "m", build: number): Promise<Body> {
  const [file, person, mix] = await Promise.all([getPack<BodyFile>("body") as unknown as Promise<BodyFile>, getPack<{ unit: number }>(model), getPack<{ unit: number }>(`build-${sex}`)]);
  const at = points(person.list("at"), person.unit);
  const [less, more] = buildMix[build];
  const add = (list: List, share: number) => { if (share) points(list, mix.unit).forEach((d, i) => { at[i] += d * share; }); };
  add(mix.list("less"), less);
  add(mix.list("more"), more);
  let floor = Infinity;
  let top = 0;
  for (let i = 1; i < SKIN * 3; i += 3) { floor = Math.min(floor, at[i]); top = Math.max(top, at[i]); }
  for (let i = 0; i < at.length; i++) at[i] = (at[i] - (i % 3 === 1 ? floor : 0)) * TENTH;
  return { points: at, file, height: (top - floor) * TENTH, bones: file.bones.map(([name, parent, head, tail]) => ({ name, parent, at: middle(at, head), end: middle(at, tail) })) };
}
