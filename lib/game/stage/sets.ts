import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, LineBasicMaterial, LineSegments, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry } from "three";
import type { SetName } from "../shows.ts";

/* The places a show can be in. The catwalk runs along z, from the back at -LONG to the front at 0, and everything here is made in code. */

export const LONG = 17.5;
export const WIDE = 1.25; // Half the catwalk.
export const HIGH = 0.32;
type Light = { colour: string; power: number };
export type Set3 = { group: Group; fog: [colour: string, near: number, far: number]; key: Light; fill: Light; rim: Light; around: number; floor: { colour: string; shine: number; rough: number }; crowd: number; tick?: (seconds: number) => void };

/** The same scatter every time, so a set never changes between visits. */
function scatter(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const matt = (colour: string, more: object = {}) => new MeshStandardMaterial({ color: colour, roughness: 0.9, ...more });
const glow = (colour: string, power = 1) => new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(power) });

function many(shape: BufferGeometry, material: Material, places: { at: [number, number, number]; size?: [number, number, number]; turn?: [number, number, number]; colour?: string }[]) {
  const mesh = new InstancedMesh(shape, material, places.length);
  const spot = new Object3D();
  places.forEach(({ at, size = [1, 1, 1], turn = [0, 0, 0], colour }, i) => { spot.position.set(...at); spot.scale.set(...size); spot.rotation.set(...turn); spot.updateMatrix(); mesh.setMatrixAt(i, spot.matrix); if (colour) mesh.setColorAt(i, new Color(colour)); });
  mesh.frustumCulled = false;
  return mesh;
}
/** A sky from the floor to overhead. `band` is how low the horizon's colour stops. */
function sky(low: string, high: string, band = 0.35, sun?: { at: [number, number, number]; colour: string; size: number }) {
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { low: { value: new Color(low) }, high: { value: new Color(high) }, band: { value: band }, sun: { value: sun ? sun.at : [0, -1, 0] }, sunColour: { value: new Color(sun?.colour ?? "#000") }, sunSize: { value: sun?.size ?? 0 } },
    vertexShader: "varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 way; uniform vec3 low, high, sun, sunColour; uniform float band, sunSize; void main() { vec3 w = normalize(way); float t = smoothstep(0.0, band, w.y); vec3 c = mix(low, high, t); if (sunSize > 0.0) { float d = distance(w, normalize(sun)); c = mix(c, sunColour, smoothstep(sunSize, sunSize * 0.92, d)); c += sunColour * 0.35 * exp(-d * 6.0); } gl_FragColor = vec4(c, 1.0); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n }".replace("; #include", ";\n#include"),
  });
  return new Mesh(new SphereGeometry(70, 32, 20), material);
}
function picture(wide: number, high: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const sheet = document.createElement("canvas");
  sheet.width = wide; sheet.height = high;
  draw(sheet.getContext("2d")!);
  const made = new CanvasTexture(sheet);
  made.colorSpace = SRGBColorSpace;
  made.anisotropy = 4;
  return made;
}
const ground = (colour: string, rough = 0.95) => { const mesh = new Mesh(new PlaneGeometry(140, 140), matt(colour, { roughness: rough })); mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true; return mesh; };

function falling(count: number, area: [number, number, number], speed: number, streak: number, colour: string, size: number, opacity: number) {
  const next = scatter(7);
  const drops = Array.from({ length: count }, () => [(next() - 0.5) * area[0], next() * area[1], -next() * area[2] + 5, 0.7 + next() * 0.6] as const);
  const each = streak ? 2 : 1;
  const at = new Float32Array(count * 3 * each);
  const shape = new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3));
  const thing = streak ? new LineSegments(shape, new LineBasicMaterial({ color: colour, transparent: true, opacity })) : new Points(shape, new PointsMaterial({ color: colour, size, transparent: true, opacity, depthWrite: false, map: picture(32, 32, (pen) => { const g = pen.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "#fff"); g.addColorStop(1, "#fff0"); pen.fillStyle = g; pen.fillRect(0, 0, 32, 32); }) }));
  thing.frustumCulled = false;
  const tick = (seconds: number) => {
    drops.forEach(([x, y, z, pace], i) => {
      const now = (((y - seconds * speed * pace) % area[1]) + area[1]) % area[1];
      const drift = streak ? 0 : Math.sin(seconds * 0.8 + i) * 0.25;
      at.set(streak ? [x, now, z, x + 0.02, now + streak, z] : [x + drift, now, z], i * 3 * each);
    });
    shape.getAttribute("position").needsUpdate = true;
  };
  tick(0);
  return { thing, tick };
}
/** Buildings down both sides and across the back, with some of the windows lit. */
function town(wall: string, lit: string[], share: number, seed: number, glass = false) {
  const next = scatter(seed);
  const windows = (on: boolean) => { const made = picture(256, 512, (pen) => { pen.fillStyle = on ? "#000" : wall; pen.fillRect(0, 0, 256, 512); const pick = scatter(seed + 3); for (let y = 10; y < 500; y += 22) for (let x = 10; x < 246; x += 24) { const bright = pick() < share; pen.fillStyle = on ? (bright ? lit[Math.floor(pick() * lit.length)] : "#000") : glass ? "#8fa6b8" : "#0c1218"; pen.globalAlpha = on ? 0.4 + pick() * 0.6 : 0.8; pen.fillRect(x, y, 14, 13); pen.globalAlpha = 1; } }); made.wrapS = made.wrapT = RepeatWrapping; return made; };
  const face = new MeshStandardMaterial({ map: windows(false), emissiveMap: windows(true), emissive: "#ffffff", emissiveIntensity: glass ? 0.25 : 1.1, roughness: glass ? 0.25 : 0.8, metalness: glass ? 0.3 : 0 });
  const places = [...Array.from({ length: 26 }, (_, i) => { const way = i % 2 ? 1 : -1; const h = 9 + next() * 14; const w = 5 + next() * 3; return { at: [way * (11 + next() * 5), h / 2, 6 - Math.floor(i / 2) * 5.2] as [number, number, number], size: [w, h, 4.6] as [number, number, number] }; }), ...Array.from({ length: 9 }, (_, i) => { const h = 10 + next() * 16; return { at: [(i - 4) * 5.4, h / 2, -34 - next() * 8] as [number, number, number], size: [5, h, 5] as [number, number, number] }; })];
  const mesh = many(new BoxGeometry(1, 1, 1), face, places);
  return mesh;
}
const arch = (material: Material, wide = 3.1, high = 4.4, thick = 0.22) => { const g = new Group(); for (const x of [-wide / 2, wide / 2]) { const post = new Mesh(new BoxGeometry(thick, high, thick), material); post.position.set(x, high / 2, 0); g.add(post); } const top = new Mesh(new BoxGeometry(wide + thick, thick, thick), material); top.position.y = high; g.add(top); return g; };
const hoops = (material: Material, count: number, wide = 4, high = 4.4, thick = 0.05) => { const g = new Group(); for (let i = 0; i < count; i++) { const one = arch(material, wide, high, thick); one.position.z = -1.6 - i * (LONG / count); g.add(one); } return g; };
type Paint = (pen: CanvasRenderingContext2D, wide: number, high: number) => void;
const PER_METRE = 110;
/** The wall at the back, with the opening the model comes out of. It's painted in metres, then lit from the middle so the edges fall away. */
function backWall(wide: number, high: number, paint: Paint, inside: [near: string, far: string], frame: Material) {
  const g = new Group();
  const map = picture(wide * PER_METRE, high * PER_METRE, (pen) => {
    pen.scale(PER_METRE, PER_METRE);
    paint(pen, wide, high);
    const pool = pen.createRadialGradient(wide / 2, high * 0.6, 0.8, wide / 2, high * 0.6, wide * 0.62);
    pool.addColorStop(0, "#0000"); pool.addColorStop(1, "#0008");
    pen.fillStyle = pool; pen.fillRect(0, 0, wide, high);
    const depth = pen.createRadialGradient(wide / 2, high - 1.1, 0.1, wide / 2, high - 1.1, 1.9);
    depth.addColorStop(0, inside[0]); depth.addColorStop(1, inside[1]);
    pen.fillStyle = depth; pen.fillRect(wide / 2 - 1.1, high - 2.9, 2.2, 2.9);
  });
  const back = new Mesh(new PlaneGeometry(wide, high), new MeshStandardMaterial({ map, roughness: 0.9 }));
  back.position.set(0, high / 2, -LONG + 0.4);
  back.receiveShadow = true;
  const round = arch(frame, 2.24, 2.92, 0.09);
  round.position.z = -LONG + 0.44;
  g.add(back, round);
  return g;
}
/** Boards laid side by side, no two quite the same shade. */
const boards = (shades: string[], each: number, across = false): Paint => (pen, wide, high) => {
  const next = scatter(41);
  for (let at = 0, i = 0; at < (across ? high : wide); at += each, i++) {
    pen.fillStyle = shades[i % shades.length];
    if (across) pen.fillRect(0, at, wide, each); else pen.fillRect(at, 0, each, high);
    pen.fillStyle = "#0003";
    if (across) pen.fillRect(0, at, wide, 0.018); else pen.fillRect(at, 0, 0.018, high);
    pen.globalAlpha = 0.09; pen.fillStyle = "#000";
    for (let k = 0; k < 9; k++) { const [a, b, l] = [next() * (across ? wide : high), at + next() * each, 0.6 + next() * 2]; if (across) pen.fillRect(a, b, l, 0.008); else pen.fillRect(b, a, 0.008, l); }
    pen.globalAlpha = 1;
  }
};
/** Hanging cloth: soft light and dark, up and down. */
const drape = (dark: string, light: string, each = 0.42): Paint => (pen, wide, high) => { const folds = pen.createLinearGradient(0, 0, wide, 0); const count = Math.round(wide / each); for (let i = 0; i <= count * 2; i++) folds.addColorStop(i / (count * 2), i % 2 ? light : dark); pen.fillStyle = folds; pen.fillRect(0, 0, wide, high); };

/** Bulbs on a wire that sags between posts. */
function bulbs(colour: string, rows: number) {
  const places: Parameters<typeof many>[2] = [];
  const wire: number[] = [];
  for (let row = 0; row < rows; row++) {
    const z = 0.5 - row * (LONG / rows);
    let last: [number, number, number] | null = null;
    for (let i = 0; i <= 26; i++) { const t = i / 26; const spot: [number, number, number] = [(t - 0.5) * 13, 5.2 - Math.sin(t * Math.PI) * 1.15, z + Math.sin(t * 9 + row) * 0.12]; if (i % 2) places.push({ at: [spot[0], spot[1] - 0.09, spot[2]] }); if (last) wire.push(...last, ...spot); last = spot; }
  }
  const g = new Group();
  g.add(many(new SphereGeometry(0.055, 10, 8), glow(colour, 2.2), places));
  g.add(new LineSegments(new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(wire), 3)), new LineBasicMaterial({ color: "#1a1a1a" })));
  return g;
}

const build: Record<SetName, () => Set3> = {
  rain: () => {
    const group = new Group();
    const drops = falling(900, [22, 9, 26], 9, 0.26, "#cfe2f2", 0, 0.32);
    group.add(sky("#4b5f77", "#0d1420", 0.5), ground("#161c24", 0.35), town("#1a222d", ["#ffd58a", "#ffe9bd", "#9fd0ff"], 0.32, 11), hoops(glow("#ff4a4a", 2.4), 5, 4.2, 4.2, 0.045), backWall(9, 4.8, boards(["#2b3644", "#25303d", "#303c4b"], 0.3), ["#7fa7d0", "#0b1118"], glow("#ff4a4a", 2.2)), drops.thing);
    return { group, fog: ["#2a3747", 14, 52], key: { colour: "#e8f0ff", power: 105 }, fill: { colour: "#7fa4d6", power: 0.9 }, rim: { colour: "#ff6a5a", power: 60 }, around: 0.5, floor: { colour: "#1b222b", shine: 0.6, rough: 0.12 }, crowd: 0.5, tick: drops.tick };
  },
  snow: () => {
    const group = new Group();
    const flakes = falling(700, [20, 8, 26], 0.75, 0, "#ffffff", 0.09, 0.95);
    const next = scatter(5);
    const hills = many(new ConeGeometry(1, 1, 7, 1), matt("#ffffff", { flatShading: true }), Array.from({ length: 13 }, (_, i) => { const h = 13 + next() * 13; return { at: [(i - 6) * 8 + next() * 4, h / 2 - 2, -40 - next() * 14] as [number, number, number], size: [h * 0.75, h, h * 0.75] as [number, number, number], turn: [0, next() * 6, 0] as [number, number, number], colour: i % 2 ? "#dfeaf5" : "#c3d6e8" }; }));
    const trees = [0, 1, 2].map((layer) => many(new ConeGeometry(1, 1.5, 9), matt(["#22463c", "#2b574a", "#e9f2f7"][layer]), Array.from({ length: 44 }, (_, i) => { const pick = scatter(i * 31 + 9); const way = i % 2 ? 1 : -1; const s = 0.8 + pick() * 0.9; return { at: [way * (6 + pick() * 9), (0.75 + layer * 0.75) * s, 4 - pick() * 30] as [number, number, number], size: [(1 - layer * 0.27) * s, s, (1 - layer * 0.27) * s] as [number, number, number] }; })));
    group.add(sky("#e6f0f8", "#6f9ecb", 0.55), ground("#eef4f9"), hills, ...trees, backWall(8, 4.4, boards(["#7a5439", "#6c4830", "#86603f", "#64422c"], 0.27, true), ["#ffd79a", "#4a2a14"], matt("#f3f7fa")), many(new BoxGeometry(1, 1, 1), matt("#ffffff"), [{ at: [0, 4.46, -LONG + 0.55], size: [8.4, 0.2, 0.7] }]), bulbs("#ffd9a0", 4), flakes.thing);
    return { group, fog: ["#dbe8f3", 22, 78], key: { colour: "#fff4e6", power: 95 }, fill: { colour: "#b9d6f5", power: 1.5 }, rim: { colour: "#cfe6ff", power: 60 }, around: 0.75, floor: { colour: "#e9f0f6", shine: 0.12, rough: 0.5 }, crowd: 0.9, tick: flakes.tick };
  },
  sun: () => {
    const group = new Group();
    const lamps = new Group();
    for (const x of [-7.5, 7.5]) for (const z of [-3, -13]) { const post = new Mesh(new CylinderGeometry(0.09, 0.13, 8), matt("#3a2a26")); post.position.set(x, 4, z); const head = many(new BoxGeometry(0.5, 0.34, 0.1), glow("#fff1cf", 2.4), Array.from({ length: 8 }, (_, i) => ({ at: [x + ((i % 4) - 1.5) * 0.58, 7.9 + Math.floor(i / 4) * 0.44, z + 0.1] as [number, number, number] }))); lamps.add(post, head); }
    const lines = many(new BoxGeometry(1, 0.012, 1), matt("#f3ead9"), [{ at: [0, 0.01, -9], size: [30, 1, 0.12] }, { at: [-6.4, 0.01, -9], size: [0.12, 1, 34] }, { at: [6.4, 0.01, -9], size: [0.12, 1, 34] }]);
    group.add(sky("#ffc27d", "#d9667a", 0.62, { at: [0.12, 0.13, -1], colour: "#fff0c4", size: 0.1 }), ground("#5b7a3c"), lines, lamps, backWall(9, 4.6, boards(["#c8452f", "#c8452f", "#f3e3c8", "#c8452f", "#c8452f", "#2f5a66"], 0.5), ["#ffcf8f", "#5a1d16"], matt("#fff4e2")), hoops(matt("#fff4e2"), 3, 4.6, 4.6, 0.07));
    return { group, fog: ["#f0a37a", 26, 80], key: { colour: "#ffe6c8", power: 82 }, fill: { colour: "#ffb48f", power: 1.2 }, rim: { colour: "#ffb15e", power: 130 }, around: 0.6, floor: { colour: "#c8553d", shine: 0.1, rough: 0.6 }, crowd: 0.8 };
  },
  city: () => {
    const group = new Group();
    group.add(sky("#dfe7ee", "#86a7c6", 0.6), ground("#9aa2ab", 0.7), town("#c4ccd4", ["#ffffff", "#dfefff"], 0.5, 23, true), backWall(9, 5, (pen, wide, high) => { const sheen = pen.createLinearGradient(0, 0, wide, high); ["#9fb6c8", "#dfe9f0", "#8ea9bd", "#c9d8e3", "#7f9cb2"].forEach((shade, i) => sheen.addColorStop(i / 4, shade)); pen.fillStyle = sheen; pen.fillRect(0, 0, wide, high); pen.fillStyle = "#47596a"; for (let x = 0; x <= wide; x += 1.125) pen.fillRect(x - 0.025, 0, 0.05, high); for (let y = 0; y <= high; y += 1.25) pen.fillRect(0, y - 0.025, wide, 0.05); }, ["#eef5fb", "#5d7385"], matt("#2c3a47")), hoops(new MeshStandardMaterial({ color: "#cfd6dc", metalness: 0.8, roughness: 0.25 }), 5, 4.2, 4.3, 0.09));
    return { group, fog: ["#ccd8e3", 24, 80], key: { colour: "#fffaf0", power: 100 }, fill: { colour: "#cfe0f2", power: 1.3 }, rim: { colour: "#ffffff", power: 70 }, around: 0.75, floor: { colour: "#d7dadd", shine: 0.35, rough: 0.2 }, crowd: 0.85 };
  },
  sea: () => {
    const group = new Group();
    const water = new Mesh(new PlaneGeometry(140, 70, 90, 40), new MeshStandardMaterial({ color: "#1f88a8", roughness: 0.12, metalness: 0.1 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, -0.15, -LONG - 36);
    const sea = water.geometry.getAttribute("position");
    const beach = ground("#ecd3a2"); beach.scale.y = 0.28; beach.position.z = -5;
    const planks = many(new BoxGeometry(1.5, 0.05, 0.3), matt("#ffffff"), Array.from({ length: 110 }, (_, i) => ({ at: [(i % 2 ? 1 : -1) * 4.4, 0.03, 4 - Math.floor(i / 2) * 0.42] as [number, number, number], size: [2.4, 1, 1] as [number, number, number], colour: ["#b98d5e", "#c89a69", "#a97d50"][i % 3] })));
    const huts = new Group();
    ["#e8594f", "#f2c14e", "#3f8fb0", "#f4f1ea", "#e58fa5", "#5aa58a"].forEach((colour, i) => { const way = i % 2 ? 1 : -1; const hut = new Group(); const walls = new Mesh(new BoxGeometry(2, 2.3, 2), matt(colour)); walls.position.y = 1.15; const roof = new Mesh(new CylinderGeometry(0.02, 1.62, 0.9, 4), matt("#fbf7ef")); roof.rotation.y = Math.PI / 4; roof.position.y = 2.75; const door = new Mesh(new PlaneGeometry(0.8, 1.7), matt("#fbf7ef")); door.position.set(way * -1.005, 0.9, 0); door.rotation.y = way * -Math.PI / 2; hut.add(walls, roof, door); hut.position.set(way * 8.2, 0, 0.5 - Math.floor(i / 2) * 5.6); huts.add(hut); });
    group.add(sky("#d9f1f4", "#3f9fd0", 0.55, { at: [-0.4, 0.42, -1], colour: "#fff8dc", size: 0.09 }), beach, water, planks, huts, bulbs("#fff0c8", 3));
    return { group, fog: ["#cfeaf0", 34, 100], key: { colour: "#fff3d9", power: 108 }, fill: { colour: "#bfe8f5", power: 1.5 }, rim: { colour: "#fff2cf", power: 90 }, around: 0.8, floor: { colour: "#c79a67", shine: 0.06, rough: 0.7 }, crowd: 0.95, tick: (s) => { for (let i = 0; i < sea.count; i++) sea.setZ(i, Math.sin(sea.getX(i) * 0.7 + s * 1.1) * 0.13 + Math.sin(sea.getY(i) * 1.1 + s * 1.6) * 0.1); sea.needsUpdate = true; water.geometry.computeVertexNormals(); } };
  },
  garden: () => {
    const group = new Group();
    const next = scatter(17);
    const leaf = matt("#ffffff", { flatShading: true });
    const leaves: Parameters<typeof many>[2] = [];
    const petals: Parameters<typeof many>[2] = [];
    const [greens, pinks] = [["#3f6f3f", "#4f8449", "#5f9a55", "#356036"], ["#f2a7bb", "#fff3f0", "#e56b8c", "#f7d5a0", "#c9a2e0"]];
    for (let h = 0; h < 5; h++) for (let i = 0; i < 90; i++) { const a = Math.PI * (i / 89); const r = 2.35 + (next() - 0.5) * 0.4; const at: [number, number, number] = [Math.cos(a) * r, 1.9 * Math.min(1, Math.sin(a) * 3) + Math.sin(a) * r * 0.95, -1.8 - h * 3.6 + (next() - 0.5) * 0.45]; leaves.push({ at, size: [0.24, 0.2, 0.24], turn: [next() * 6, next() * 6, 0], colour: greens[i % 4] }); if (i % 2) petals.push({ at: [at[0] * 0.96, at[1] - 0.05, at[2] + 0.22], size: [0.11, 0.09, 0.11], colour: pinks[Math.floor(next() * 5)] }); }
    for (let i = 0; i < 420; i++) { const way = i % 2 ? 1 : -1; const [x, z] = [way * (7 + next() * 3), 4 - next() * 27]; leaves.push({ at: [x, 0.4 + next() * 1.6, z], size: [0.6 + next() * 0.5, 0.5, 0.6], turn: [next() * 6, next() * 6, 0], colour: greens[i % 4] }); if (i % 2) petals.push({ at: [x - way * 0.6, 0.5 + next() * 1.6, z], size: [0.13, 0.13, 0.13], colour: pinks[i % 5] }); }
    const trees = many(new SphereGeometry(1, 9, 7), leaf, Array.from({ length: 40 }, (_, i) => ({ at: [(i % 2 ? 1 : -1) * (12 + next() * 10), 3.5 + next() * 2.5, 6 - next() * 44] as [number, number, number], size: [2.6, 2.8, 2.6] as [number, number, number], colour: greens[(i >> 1) % 4] })));
    const back = many(new SphereGeometry(1, 9, 7), leaf, Array.from({ length: 34 }, (_, i) => ({ at: [(i - 16.5) * 1.9, 1.6 + next() * 2.2, -30 - next() * 7] as [number, number, number], size: [2.4, 2.6, 2.2] as [number, number, number], colour: greens[i % 4] })));
    group.add(back, sky("#f3f7e4", "#8fc4de", 0.55), ground("#7fae62"), many(new SphereGeometry(1, 7, 5), leaf, leaves), many(new SphereGeometry(1, 8, 6), matt("#ffffff"), petals), trees);
    return { group, fog: ["#e2efd6", 22, 72], key: { colour: "#fff6df", power: 100 }, fill: { colour: "#d8f0c8", power: 1.4 }, rim: { colour: "#fff0c0", power: 90 }, around: 0.75, floor: { colour: "#f4efe6", shine: 0.1, rough: 0.55 }, crowd: 0.95 };
  },
  night: () => {
    const group = new Group();
    const next = scatter(29);
    const stars = new Points(new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(Array.from({ length: 700 }, () => { const [a, y] = [next() * Math.PI * 2, 0.05 + next() * 0.9]; const r = Math.sqrt(1 - y * y) * 66; return [Math.cos(a) * r, y * 66, Math.sin(a) * r]; }).flat()), 3)), new PointsMaterial({ color: "#ffffff", size: 0.3, fog: false }));
    const moon = new Mesh(new CircleGeometry(3, 40), new MeshBasicMaterial({ color: "#fdf3d0", fog: false }));
    moon.position.set(-11, 17, -58);
    const drapes = new Group();
    for (const way of [-1, 1]) { const shape = new PlaneGeometry(30, 7.5, 160, 1); const p = shape.getAttribute("position"); for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5) * 0.16 + Math.sin(p.getX(i) * 13) * 0.05); shape.computeVertexNormals(); const cloth = new Mesh(shape, matt("#2a2352", { side: DoubleSide, roughness: 0.6 })); cloth.rotation.y = way * -Math.PI / 2; cloth.position.set(way * 8.4, 3.75, -8); drapes.add(cloth); }
    const lamps = new Group();
    for (const [z, r] of [[-3, 1], [-8.5, 1.15], [-14, 1.3]] as const) { const ring = new Mesh(new TorusGeometry(r, 0.03, 10, 64), new MeshStandardMaterial({ color: "#d8b45c", metalness: 1, roughness: 0.25 })); ring.rotation.x = Math.PI / 2; ring.position.set(0, 4.5, z); lamps.add(ring, many(new SphereGeometry(0.055, 10, 8), glow("#ffdf9c", 3), Array.from({ length: 18 }, (_, i) => ({ at: [Math.cos((i / 18) * 6.283) * r, 4.58, z + Math.sin((i / 18) * 6.283) * r] as [number, number, number] })))); }
    group.add(sky("#27305e", "#070a18", 0.6), ground("#0d1022", 0.4), stars, moon, drapes, lamps, backWall(16, 6.4, drape("#1a1440", "#4a3d8f"), ["#ffcf7d", "#2a1636"], glow("#d8a84a", 1.5)), bulbs("#ffd98a", 3));
    return { group, fog: ["#141a3a", 18, 60], key: { colour: "#fff0d8", power: 84 }, fill: { colour: "#8d8fe0", power: 0.8 }, rim: { colour: "#ffc56a", power: 100 }, around: 0.45, floor: { colour: "#15152b", shine: 0.55, rough: 0.12 }, crowd: 0.45 };
  },
  gallery: () => {
    const group = new Group();
    const wall = matt("#f2efea");
    for (const way of [-1, 1]) { const side = new Mesh(new PlaneGeometry(40, 7), wall); side.rotation.y = way * -Math.PI / 2; side.position.set(way * 8, 3.5, -8); side.receiveShadow = true; group.add(side); }
    const roof = new Mesh(new PlaneGeometry(16, 40), matt("#ffffff")); roof.rotation.x = Math.PI / 2; roof.position.set(0, 7, -8);
    const inks = [["#cf2e33", "#efbe35", "#2f5fb3"], ["#1f7f8c", "#f4e9d8", "#e67a2e"], ["#22242a", "#eba0b5", "#efbe35"], ["#2f7a55", "#f4f3f0", "#cf2e33"], ["#263556", "#a5cbe6", "#e67a2e"], ["#b9a6dc", "#22242a", "#efbe35"]];
    inks.forEach((ink, i) => {
      const way = i % 2 ? 1 : -1; const pick = scatter(i * 77 + 5);
      const art = new Mesh(new PlaneGeometry(3.4, 2.7), new MeshStandardMaterial({ roughness: 0.8, map: picture(512, 406, (pen) => { pen.fillStyle = ink[1]; pen.fillRect(0, 0, 512, 406); for (let k = 0; k < 9; k++) { pen.fillStyle = ink[k % 3]; pen.beginPath(); const [x, y, s] = [pick() * 512, pick() * 406, 40 + pick() * 120]; if (k % 3 === 0) pen.arc(x, y, s * 0.8, 0, 7); else if (k % 3 === 1) pen.rect(x - s, y - s / 3, s * 2, s * 0.7); else { pen.moveTo(x, y - s); pen.lineTo(x + s, y + s); pen.lineTo(x - s, y + s); } pen.fill(); } }) }));
      art.rotation.y = way * -Math.PI / 2; art.position.set(way * 7.94, 3.5, -1 - Math.floor(i / 2) * 5.6);
      const frame = new Mesh(new BoxGeometry(0.06, 2.86, 3.56), matt("#1b1b1d")); frame.position.set(way * 7.99, 3.5, art.position.z);
      group.add(frame, art);
    });
    group.add(roof, many(new BoxGeometry(1, 0.05, 0.16), glow("#ffffff", 1.8), Array.from({ length: 14 }, (_, i) => ({ at: [(i % 2 ? 1 : -1) * 3.2, 6.95, 3 - Math.floor(i / 2) * 3.4] as [number, number, number], size: [2.4, 1, 1] as [number, number, number] }))), ground("#b98f63", 0.4), backWall(16, 7, (pen, wide, high) => { pen.fillStyle = "#c3262c"; pen.fillRect(0, 0, wide, high); pen.fillStyle = "#efbe35"; pen.beginPath(); pen.arc(wide / 2 - 3.6, 2.6, 1.5, 0, 7); pen.fill(); pen.fillStyle = "#263556"; pen.fillRect(wide / 2 + 2.2, 1.1, 2.9, 2.9); pen.fillStyle = "#f4e9d8"; pen.beginPath(); pen.arc(wide / 2 + 3.65, 2.55, 1.45, 0, Math.PI); pen.fill(); }, ["#fff6ea", "#7d1519"], matt("#f7f3ec")));
    return { group, fog: ["#efebe4", 30, 90], key: { colour: "#fff8ee", power: 95 }, fill: { colour: "#ffffff", power: 1.35 }, rim: { colour: "#ffffff", power: 60 }, around: 0.75, floor: { colour: "#ffffff", shine: 0.3, rough: 0.2 }, crowd: 0.9 };
  },
};
export const makeSet = (name: SetName) => build[name]();

export function throwAway(group: Object3D) {
  group.traverse((part) => {
    if (!(part instanceof Mesh || part instanceof Points || part instanceof LineSegments)) return;
    part.geometry.dispose();
    for (const material of [part.material].flat() as (Material & Record<string, unknown>)[]) { for (const value of Object.values(material)) if (value instanceof CanvasTexture) value.dispose(); material.dispose(); }
    if (part instanceof InstancedMesh) part.dispose();
  });
  group.removeFromParent();
}
