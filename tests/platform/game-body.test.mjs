import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { before, test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { Dressed } from "../../lib/game/body/dress.ts";
import { bodyMesh, clothMesh, hemOf } from "../../lib/game/body/fit.ts";
import { getPack } from "../../lib/game/body/pack.ts";
import { idle, poseFor, standing, standingAt, stepping } from "../../lib/game/body/pose.ts";
import { makeBody } from "../../lib/game/body/shape.ts";
import { rigOf, solve } from "../../lib/game/body/solve.ts";
import { itemOf, items } from "../../lib/game/clothes.ts";
import { builds, hairs, models, startOf } from "../../lib/game/look.ts";
import { shows } from "../../lib/game/shows.ts";

const files = new URL("../../public/play/", import.meta.url);
// The game fetches its files from the site. Here they come straight off the disk.
before(() => { globalThis.fetch = async (path) => new Response(readFileSync(new URL(path.replace("/play/", ""), files))); });

/** Where every bone starts, after a pose. */
function placed(body, pose, heel = 0) {
  const { root, local } = solve(rigOf(body.bones), pose, heel);
  const spots = [];
  const turns = [];
  body.bones.forEach(({ parent, at }, i) => {
    if (parent < 0) { spots.push(root.clone()); turns.push(local[i].clone()); return; }
    const from = body.bones[parent].at;
    spots.push(new Vector3(at[0] - from[0], at[1] - from[1], at[2] - from[2]).applyQuaternion(turns[parent]).add(spots[parent]));
    turns.push(new Quaternion().copy(turns[parent]).multiply(local[i]));
  });
  return (name) => spots[body.bones.findIndex((bone) => bone.name === name)];
}

test("every picture and 3D file the game asks for is there, and there are no others", () => {
  const field = (id) => (id === "denim-jacket" || id === "biker" ? "field" : id);
  const wanted = [
    "body.bin", "build-f.bin", "build-m.bin", "eyes.bin", "lashes.bin", "lashes.webp",
    ...["f", "m"].flatMap((sex) => [`brow-${sex}.bin`, `brow-${sex}.webp`, ...[0, 1, 2, 3, 4, 5].map((n) => `skin-${sex}${n}.webp`)]),
    ...[1, 2, 3].map((n) => `seat-${n}.bin`), ...models.flatMap(({ id, like }) => [`${id}.bin`, `eye-${like.eyes}.webp`, `thumb/model-${id}.webp`]),
    ...hairs.flatMap((hair) => [`thumb/hair-${hair}.webp`, ...(hair === "shaved" ? [] : [`hair/${hair}.bin`]), ...(hair === "shaved" || hair === "afro" ? [] : [`hair/${hair}.webp`])]),
    ...items.flatMap(({ id, held, folds, shade }) => [`thumb/item-${id}.webp`, ...(held ? [] : [`wear/${field(id)}.bin`]), ...(folds ? [`wear/${folds}-n.webp`] : []), ...(shade ? [`wear/${shade}-d.webp`] : [])]),
    ...shows.map(({ id }) => `thumb/show-${id}.webp`), "thumb/poster.webp",
  ];
  const found = readdirSync(files, { recursive: true }).map((name) => name.replaceAll("\\", "/")).filter((name) => name.includes("."));
  assert.deepEqual(found.sort(), [...new Set(wanted)].sort());
});

test("a foot that's down stays where it is, for every model", async () => {
  for (const { id, sex } of models) {
    const body = await makeBody(id, sex, 1);
    assert.ok(body.height > 1.6 && body.height < 2, `${id} is ${body.height} m tall`);
    for (const side of [0, 1]) {
      const name = side ? "toe1-1.R" : "toe1-1.L";
      // From landing flat until just before it lifts.
      const spots = [0.2, 0.4, 0.6, 0.8, 1, 1.15].map((since) => placed(body, stepping(10 + side + since))(name));
      for (const spot of spots) assert.ok(spot.distanceTo(spots[0]) < 0.02, `${id} slides ${spot.distanceTo(spots[0]).toFixed(3)} m`);
    }
  }
});

test("nobody floats, sinks or falls apart, whatever the pose, build or heel", async () => {
  const poses = [standing, poseFor("hip"), poseFor("out"), poseFor("up"), idle(3), idle(8), standingAt(standing, -9), ...Array.from({ length: 16 }, (_, i) => stepping(i / 8))];
  for (const { id, sex } of [models[0], models[5]]) for (const build of builds.keys()) {
    const body = await makeBody(id, sex, build);
    for (const heel of [0, 0.42]) for (const pose of poses) {
      const at = placed(body, pose, heel);
      const toes = [at("toe1-1.L").y, at("toe1-1.R").y];
      assert.ok(Math.min(...toes) > -0.01 && Math.min(...toes) < 0.05, `lowest toe at ${Math.min(...toes)}`);
      const head = at("head").y;
      assert.ok(head > body.height * 0.82 && head < body.height + 0.1, `head at ${head} of ${body.height}`);
    }
  }
});

test("clothes fit every model, and cover what they should", async () => {
  for (const { id, sex } of [models[2], models[5]]) for (const build of [0, 3]) {
    const body = await makeBody(id, sex, build);
    const bare = bodyMesh(body, []).index.length;
    for (const item of items.filter(({ held }) => !held)) {
      const file = await getPack(`wear/${item.id === "denim-jacket" || item.id === "biker" ? "field" : item.id}`);
      const mesh = clothMesh(file, body, [], undefined, 0, item.flows);
      assert.ok(mesh.points.every(Number.isFinite) && mesh.weights.every((w) => w >= 0 && w <= 1.0001), item.id);
      for (let i = 0; i < mesh.points.length; i += 3) assert.ok(Math.hypot(mesh.points[i], mesh.points[i + 2]) < 1.1 && mesh.points[i + 1] > -0.15 && mesh.points[i + 1] < body.height + 0.35, `${item.id} on ${id}`);
      if (!["dress", "top", "bottom", "coat"].includes(item.slot)) continue;
      const over = [{ deep: file.list("deep"), edge: file.list("edge"), hem: item.flows ? hemOf(file, body) : undefined }];
      assert.ok(bodyMesh(body, over).index.length < bare, `${item.id} hides some skin, so none can poke through`);
    }
  }
});

test("hems are measured in the right order, from a gown to a party dress", async () => {
  const body = await makeBody("ines", "f", 1);
  const hems = Object.fromEntries(await Promise.all(["gown", "sundress", "party"].map(async (id) => [id, hemOf(await getPack(`wear/${id}`), body)])));
  assert.ok(hems.gown < 0.25 && hems.gown < hems.sundress && hems.sundress < hems.party, JSON.stringify(hems));
});

test("a model is only made again when the person changes, not their clothes", () => {
  const person = startOf("mei", 1);
  assert.equal(Dressed.key(person), Dressed.key({ ...person, skin: 4, hair: "long", hairColour: 6 }));
  assert.notEqual(Dressed.key(person), Dressed.key({ ...person, build: 2 }));
  assert.equal(itemOf("slip").flows, true);
});
