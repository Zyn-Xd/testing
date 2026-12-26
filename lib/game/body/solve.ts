import { Matrix4, Quaternion, Vector3 } from "three";
import type { Pose, V3 } from "./pose.ts";
import type { Bone } from "./shape.ts";

/* Turning a pose into a turn for every bone. The legs are worked back from where the feet are, so a foot that's down stays where it is. */

const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const turned = (turn: number, roll: number, lean: number) => new Quaternion().setFromAxisAngle(Y, turn).multiply(new Quaternion().setFromAxisAngle(Z, roll)).multiply(new Quaternion().setFromAxisAngle(X, lean));
/** Turns one direction into another without twisting: `hint` says which way the front of the limb faces. */
function aim(from: Vector3, hintFrom: Vector3, to: Vector3, hintTo: Vector3) {
  const frame = (along: Vector3, hint: Vector3) => { const y = along.clone().normalize(); const x = new Vector3().crossVectors(y, hint).normalize(); return new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)); };
  return new Quaternion().setFromRotationMatrix(frame(to, hintTo).multiply(frame(from, hintFrom).transpose()));
}
/** The middle joint of a limb of two parts that has to reach from one point to another, bent towards `pole`. */
function reach(a: Vector3, target: Vector3, one: number, two: number, pole: Vector3) {
  const along = target.clone().sub(a);
  const far = Math.min(along.length(), (one + two) * 0.9995);
  along.normalize();
  const side = pole.clone().addScaledVector(along, -pole.dot(along)).normalize();
  const x = (one * one - two * two + far * far) / (2 * far);
  return { joint: a.clone().addScaledVector(along, x).addScaledVector(side, Math.sqrt(Math.max(0, one * one - x * x))), end: a.clone().addScaledVector(along, far) };
}

export type Turns = { root: Vector3; local: Quaternion[] };
export type Rig = { bones: Bone[]; id: (name: string) => number };
export const rigOf = (bones: Bone[]): Rig => { const ids = new Map(bones.map(({ name }, i) => [name, i])); return { bones, id: (name) => { const i = ids.get(name); if (i === undefined) throw new Error(`No bone ${name}`); return i; } }; };

/** Every bone's turn for a pose. `heel` is how high the shoe holds the heel, as an angle, and `bulk` how far the clothes stand out at the hip. */
export function solve(rig: Rig, pose: Pose, heel = 0, bulk = 0): Turns {
  const { bones, id } = rig;
  const at = (name: string) => new Vector3().fromArray(bones[id(name)].at);
  const world: (Quaternion | undefined)[] = bones.map(() => undefined);
  const set = (name: string, q: Quaternion) => { world[id(name)] = q; };
  const hips = turned(pose.hips.turn, pose.hips.roll, pose.hips.lean);
  const chest = hips.clone().multiply(turned(pose.chest.turn, pose.chest.roll, pose.chest.lean));
  set("root", hips);
  // The spine shares the turn out from the hips to the chest, and the neck from the chest to the head.
  ["spine05", "spine04", "spine03", "spine02", "spine01"].forEach((name, i) => set(name, hips.clone().slerp(chest, (i + 1) / 5)));
  const head = turned(pose.head.turn, pose.head.roll, pose.head.lean); // The eyes stay on the audience, whatever the shoulders do.
  ["neck01", "neck02", "neck03", "head"].forEach((name, i) => set(name, chest.clone().slerp(head, [0.3, 0.55, 0.8, 1][i])));

  // Legs. First the feet, then the hips as high as both legs allow, then the knees.
  const sides = ["L", "R"] as const;
  const root = at("root");
  const feet = sides.map((s, i) => {
    const foot = pose.feet[i];
    const way = i ? -1 : 1;
    const [ankle, ball] = [at(`foot.${s}`), at(`toe1-1.${s}`)];
    ball.y = 0.012;
    const turn = new Quaternion().setFromAxisAngle(Y, foot.turn * way);
    const pitch = heel + foot.pitch;
    const pivot = pitch >= 0 ? ball : new Vector3(ankle.x, 0, ankle.z - 0.045);
    const q = turn.clone().multiply(new Quaternion().setFromAxisAngle(X, pitch));
    const place = new Vector3(foot.x * way, foot.up, foot.z);
    const point = ankle.clone().sub(pivot).applyQuaternion(q).add(pivot.clone().sub(new Vector3(ankle.x, 0, ankle.z)).applyQuaternion(turn)).add(place);
    return { q, turn, point, up: pitch >= 0 };
  });
  const lengths = sides.map((s) => [at(`upperleg01.${s}`).distanceTo(at(`lowerleg01.${s}`)), at(`lowerleg01.${s}`).distanceTo(at(`foot.${s}`))] as const);
  const hipOf = (i: number, base: Vector3) => at(`upperleg01.${sides[i]}`).sub(root).applyQuaternion(hips).add(base);
  const base = new Vector3(pose.hips.x, 10, pose.hips.z + root.z);
  feet.forEach(({ point }, i) => {
    const from = hipOf(i, new Vector3(base.x, 0, base.z));
    const long = (lengths[i][0] + lengths[i][1]) * 0.998;
    const flat = (from.x - point.x) ** 2 + (from.z - point.z) ** 2;
    base.y = Math.min(base.y, point.y + Math.sqrt(Math.max(0.01, long * long - flat)) - from.y);
  });
  base.y -= pose.hips.down * 0.5;
  sides.forEach((s, i) => {
    const { q, turn, point } = feet[i];
    const forward = Z.clone().applyQuaternion(turn.clone().slerp(hips, 0.5));
    const from = hipOf(i, base);
    const { joint, end } = reach(from, point, lengths[i][0], lengths[i][1], forward);
    const [hip, knee, ankle] = [at(`upperleg01.${s}`), at(`lowerleg01.${s}`), at(`foot.${s}`)];
    const thigh = aim(knee.clone().sub(hip), Z, joint.clone().sub(from), forward);
    const shin = aim(ankle.clone().sub(knee), Z, end.clone().sub(joint), forward);
    set(`pelvis.${s}`, hips);
    set(`upperleg01.${s}`, thigh); set(`upperleg02.${s}`, thigh); set(`lowerleg01.${s}`, shin); set(`lowerleg02.${s}`, shin);
    set(`foot.${s}`, q);
    set(`toe1-1.${s}`, feet[i].up ? turn : q);
  });

  sides.forEach((s, i) => {
    const way = i ? -1 : 1;
    const arm = pose.arms[i];
    const dir = ([x, y, z]: V3) => new Vector3(x * way, y, z).normalize().applyQuaternion(chest);
    const [shoulder, elbow, wrist, tip] = [at(`upperarm01.${s}`), at(`lowerarm01.${s}`), at(`wrist.${s}`), at(`finger3-1.${s}`)];
    let [upper, lower] = [dir(arm.upper), dir(arm.lower)];
    const raised = Math.max(0, upper.y);
    // Shoulders drop when the arms hang, and rise with them.
    const collar = chest.clone().multiply(turned(0, way * (raised * 0.42 - Math.max(0, -upper.y) * 0.13), 0));
    set(`clavicle.${s}`, collar); set(`shoulder01.${s}`, collar);
    if (arm.hip > 0) {
      // Where the hand rests: on the side of the waist, just above the hip bone.
      const [spine, hip] = [at("spine04"), at(`upperleg01.${s}`)];
      const rest = new Vector3(hip.x + way * (0.075 + bulk), (spine.y * 0.55 + hip.y * 0.45) + 0.03, spine.z + 0.05).sub(root).applyQuaternion(hips).add(base);
      const from = shoulder.clone().sub(root).applyQuaternion(chest).add(base);
      const { joint, end } = reach(from, rest, shoulder.distanceTo(elbow), elbow.distanceTo(wrist), new Vector3(way, -0.1, -0.55).applyQuaternion(chest));
      upper = upper.lerp(joint.clone().sub(from).normalize(), arm.hip).normalize();
      lower = lower.lerp(end.clone().sub(joint).normalize(), arm.hip).normalize();
    }
    const front = (along: Vector3) => { const hint = Z.clone().applyQuaternion(chest); return Math.abs(along.dot(hint)) > 0.9 ? Y.clone() : hint; };
    const palm = new Vector3(-way * 0.25, 0, 1).applyQuaternion(chest);
    const one = aim(elbow.clone().sub(shoulder), Z, upper, front(upper));
    const two = aim(wrist.clone().sub(elbow), Z, lower, front(lower).lerp(palm, 0.5).normalize());
    // The thumb says which way a hand faces: forwards when it hangs, and round behind when it's on the hip.
    const thumb = at(`finger1-2.${s}`).sub(wrist);
    const lead = arm.hip > 0.5 ? new Vector3(way * 0.2, 0.5, -0.9) : arm.upper[1] > 0 ? new Vector3(0, 0, 1) : new Vector3(-way * 0.35, 0.1, 1);
    const hand = aim(tip.clone().sub(wrist), thumb, dir(arm.hand), lead.applyQuaternion(chest));
    set(`upperarm01.${s}`, one); set(`upperarm02.${s}`, one); set(`lowerarm01.${s}`, two); set(`lowerarm02.${s}`, two.clone().slerp(hand, 0.5)); set(`wrist.${s}`, hand);
  });
  const local = bones.map(({ parent, name }, i) => {
    // Relaxed fingers curl a little, more towards the small one.
    if (name.startsWith("finger")) { const [, finger, joint, s] = /^finger(\d)-(\d)\.(.)$/.exec(name)!; const way = s === "L" ? 1 : -1; const curl = finger === "1" ? 0.06 : 0.1 + Number(finger) * 0.045 + Number(joint) * 0.05; return curlOf(rig, name, curl * way); }
    const own = world[i] ?? new Quaternion();
    return parent < 0 ? own.clone() : world[parent]!.clone().invert().multiply(own);
  });
  return { root: base, local };
}
/** Bends a finger towards the palm: round the line across the hand. */
function curlOf({ bones, id }: Rig, name: string, angle: number) {
  const s = name.slice(-1);
  const across = new Vector3().fromArray(bones[id(`finger5-1.${s}`)].at).sub(new Vector3().fromArray(bones[id(`finger2-1.${s}`)].at)).normalize();
  return new Quaternion().setFromAxisAngle(across, name.startsWith("finger1") ? -angle : angle * -1);
}
