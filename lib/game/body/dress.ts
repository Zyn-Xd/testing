import { BoxGeometry, type BufferGeometry, BufferAttribute, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, Matrix3, Matrix4, Mesh as Solid, MeshPhysicalMaterial, NoColorSpace, Quaternion, RepeatWrapping, type SkinnedMesh, SRGBColorSpace, type Texture, TextureLoader, TubeGeometry, Vector3 } from "three";
import { colours, type Item, itemOf, type Slot } from "../clothes.ts";
import { hairColours, type Look, modelOf, type Person, withBasics } from "../look.ts";
import { Doll } from "./doll.ts";
import { clothMaterial } from "./fabric.ts";
import { bodyMesh, type ClothFile, clothMesh, covers, hemOf, type Mesh, type Over } from "./fit.ts";
import { getPack } from "./pack.ts";
import { type Pose, standing } from "./pose.ts";
import { makeBody } from "./shape.ts";

/* Dressing a model: which pieces to fetch, what goes over what, and only making again what changed. */

const pictures = new Map<string, Promise<Texture>>();
function getPicture(name: string, coloured = false): Promise<Texture> {
  let found = pictures.get(name);
  if (!found) {
    found = new TextureLoader().loadAsync(`/play/${name}.webp`).then((picture) => { picture.colorSpace = coloured ? SRGBColorSpace : NoColorSpace; picture.anisotropy = 8; picture.wrapS = picture.wrapT = RepeatWrapping; return picture; });
    found.catch(() => pictures.delete(name));
    pictures.set(name, found);
  }
  return found;
}
/** Two garments share a file when only the cloth differs. */
const fileOf = (item: Item) => (item.id === "denim-jacket" || item.id === "biker" ? "field" : item.id);
const getCloth = (item: Item) => getPack<ClothFile>(`wear/${fileOf(item)}`) as unknown as Promise<ClothFile>;

type Piece = { item: Item; file: ClothFile; layer: number };
/** What lies over what. Higher covers lower. */
function layerOf(item: Item, look: Look) {
  const bottom = look.wears.bottom && itemOf(look.wears.bottom.id);
  if (item.slot === "shoes") return item.tall && (!bottom || bottom.slim) ? 1.5 : 0.5;
  if (item.slot === "bottom") return 1;
  if (item.slot === "top") return item.tuck ? 0.8 : 2;
  if (item.slot === "dress") return 2;
  if (item.slot === "coat") return 3;
  return item.id === "long-gloves" ? 0.4 : item.slot === "hat" ? 5 : 4;
}
/** How far the clothes stand out from the body, for resting a hand on a hip or hanging a bag over a coat. */
const bulks: Record<string, number> = { gown: 0.02, sundress: 0.02, ruffle: 0.02, party: 0.02, "full-skirt": 0.03, "lace-skirt": 0.02, "tiered-skirt": 0.02, joggers: 0.015, blazer: 0.025, double: 0.025, dinner: 0.025, "denim-jacket": 0.03, biker: 0.03, puffer: 0.055, raincoat: 0.055, "long-coat": 0.055, robe: 0.035 };
const hides = (item: Item) => ["dress", "top", "bottom", "coat", "shoes"].includes(item.slot) || item.id === "long-gloves";

const onHead = new Set(["glasses", "sunglasses", "hoops"]);

/** Arms and legs straight down: where the patterns are measured from. */
const plumb: Pose = { ...standing, hips: { x: 0, z: 0, down: 0, turn: 0, roll: 0, lean: 0 }, chest: { turn: 0, roll: 0, lean: 0 }, head: { turn: 0, roll: 0, lean: 0 }, feet: [{ x: 0.09, z: 0, up: 0, pitch: 0, turn: 0 }, { x: 0.09, z: 0, up: 0, pitch: 0, turn: 0 }] };

/** Skin, with a plain vest and shorts painted in, in the colour of what goes over them. Below the neck only the vest is as blue as it is red, so that's how it's found. */
function skinMaterial(map: Texture, under: string) {
  const material = new MeshPhysicalMaterial({ map, roughness: 0.55, sheen: 0.2, sheenRoughness: 0.5, sheenColor: new Color("#ff9a76").multiplyScalar(0.4), specularIntensity: 0.5 });
  const vest = { value: new Color(under) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.vest = vest;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float high;").replace("#include <begin_vertex>", "#include <begin_vertex>\nhigh = position.y;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 vest; varying float high;").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vest, step(high, 1.5) * smoothstep(0.72, 0.92, diffuseColor.b / max(diffuseColor.r, 0.004)));");
  };
  material.customProgramCacheKey = () => "skin";
  return material;
}

export class Dressed {
  readonly doll: Doll;
  private readonly made = new Map<string, { key: string; paint: string; mesh: SkinnedMesh | Group }>();
  private held: { group: Group; slack: number } | null = null;
  private readonly plumb: Matrix4[];
  readonly who: string;
  private constructor(doll: Doll, who: string) {
    this.doll = doll;
    this.who = who;
    doll.pose(plumb);
    doll.group.updateMatrixWorld(true);
    doll.skeleton.update();
    this.plumb = doll.joints.map((_, i) => new Matrix4().fromArray(doll.skeleton.boneMatrices!, i * 16));
    doll.pose(standing);
  }
  static key = ({ model, build }: Person) => `${model}.${build}`;
  static async make(look: Look) {
    const { model, build } = look.person;
    const dressed = new Dressed(new Doll(await makeBody(model, modelOf(model).sex, build)), Dressed.key(look.person));
    await dressed.wear(look);
    return dressed;
  }

  /** Changes into a look. Everything is fetched first, so nobody is ever seen half dressed. */
  async wear(chosen: Look) {
    const look = withBasics(chosen);
    const { person } = look;
    const model = modelOf(person.model);
    const worn = Object.values(look.wears).flatMap((one) => { const item = itemOf(one.id); return item ? [{ one, item }] : []; });
    const [skin, eye, brow, lash, hairShape, hairPicture, [eyes, brows, lashes], pieces, extras] = await Promise.all([
      getPicture(`skin-${model.sex}${person.skin}`, true), getPicture(`eye-${model.like.eyes}`, true), getPicture(`brow-${model.sex}`), getPicture("lashes"),
      person.hair === "shaved" ? null : (getPack<ClothFile>(`hair/${person.hair}`) as unknown as Promise<ClothFile>), person.hair === "shaved" || person.hair === "afro" ? null : getPicture(`hair/${person.hair}`),
      Promise.all(["eyes", `brow-${model.sex}`, "lashes"].map((name) => getPack<ClothFile>(name) as unknown as Promise<ClothFile>)),
      Promise.all(worn.filter(({ item }) => !item.held).map(async ({ item }): Promise<Piece> => ({ item, file: await getCloth(item), layer: layerOf(item, look) }))),
      Promise.all(worn.map(async ({ item }) => ({ folds: item.folds ? await getPicture(`wear/${item.folds}-n`) : undefined, shade: item.shade ? await getPicture(`wear/${item.shade}-d`) : undefined }))),
    ] as const);
    const { body } = this.doll;
    const above = (layer: number): { over: Over[]; key: string } => { const list = pieces.filter((piece) => piece.layer > layer && hides(piece.item)); return { over: list.map(({ file, item }) => ({ deep: file.list("deep"), edge: file.list("edge"), hem: item.flows ? hemOf(file, body) : undefined, tuck: item.slot === "coat" ? 0.014 : undefined })), key: list.map(({ item }) => item.id).sort().join() }; };
    const wanted = new Set<string>();
    const put = (slot: string, key: string, paint: string, make: () => Mesh, material: () => MeshPhysicalMaterial, spots = false) => {
      wanted.add(slot);
      const now = this.made.get(slot);
      if (now?.key === key && now.paint === paint) return;
      if (now?.key === key) { const mesh = now.mesh as SkinnedMesh; (mesh.material as MeshPhysicalMaterial).dispose(); mesh.material = material(); now.paint = paint; return; }
      const shape = make();
      const mesh = this.doll.add(shape, material());
      if (spots) this.measure(mesh.geometry, shape);
      this.drop(slot);
      this.made.set(slot, { key, paint, mesh });
    };

    const all = above(0);
    const lining = look.wears.dress ?? look.wears.top;
    const under = lining ? colours[lining.colour].hex : "#4a4c52";
    put("skin", all.key, `${model.sex}${person.skin}${under}`, () => bodyMesh(body, all.over), () => skinMaterial(skin, under));
    put("eyes", "", model.like.eyes, () => clothMesh(eyes, body), () => new MeshPhysicalMaterial({ map: eye, roughness: 0.2, envMapIntensity: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.05, alphaTest: 0.5 }));
    const hairColour = hairColours[person.hairColour];
    const browColour = new Color(hairColour).lerp(new Color("#1b120c"), 0.45);
    put("brows", "", hairColour, () => clothMesh(brows, body), () => new MeshPhysicalMaterial({ map: brow, color: browColour, transparent: true, depthWrite: false, roughness: 0.9, side: DoubleSide }));
    put("lashes", "", "", () => clothMesh(lashes, body), () => new MeshPhysicalMaterial({ map: lash, color: "#0d0908", transparent: true, depthWrite: false, roughness: 0.9, side: DoubleSide }));
    const hat = pieces.find(({ item }) => item.slot === "hat");
    if (hairShape) put("hair", `${person.hair}.${hat?.item.id ?? ""}`, hairColour, () => clothMesh(hairShape, body, [], hat && ((point) => covers(hat.file.list("edge"), point))), () => person.hair === "afro" ? clothMaterial({ colour: hairColour, on: hairColour, pattern: "plain", fabric: "curl" }) : new MeshPhysicalMaterial({ map: hairPicture, color: new Color(hairColour).multiplyScalar(1.55), alphaTest: 0.3, transparent: true, forceSinglePass: true, side: DoubleSide, roughness: 0.46, sheen: 0.35, sheenRoughness: 0.4, sheenColor: new Color(hairColour), specularIntensity: 0.7 }), person.hair === "afro");

    const coatBulk = look.wears.coat ? (bulks[look.wears.coat.id] ?? 0) : 0;
    this.doll.bulk = Math.max(0, ...worn.map(({ item }) => bulks[item.id] ?? 0));
    let heel = 0;
    let held: Group | null = null;
    worn.forEach(({ one, item }, i) => {
      heel = Math.max(heel, item.heel ?? 0);
      const colour = colours[one.colour];
      const paint = `${one.colour}.${one.pattern}.${item.fabric}`;
      const material = () => clothMaterial({ colour: colour.hex, on: colour.on, pattern: one.pattern, fabric: item.fabric, normal: extras[i].folds, detail: extras[i].shade });
      if (item.held) {
        wanted.add(item.slot);
        const now = this.made.get(item.slot);
        if (now?.key === item.id && now.paint === paint) { held = now.mesh as Group; return; }
        held = heldBag(item.id, material(), item.fabric === "satin");
        this.doll.group.add(held);
        this.drop(item.slot);
        this.made.set(item.slot, { key: item.id, paint, mesh: held });
        return;
      }
      const piece = pieces.find((one) => one.item === item)!;
      const { over, key } = above(piece.layer);
      put(item.slot, `${item.id}|${key}|${piece.layer === 4 ? coatBulk : ""}`, paint, () => clothMesh(piece.file, body, over, undefined, piece.layer === 4 && !onHead.has(item.id) ? coatBulk : 0, item.flows), material, true);
    });
    this.doll.heel = heel;
    this.held = held && { group: held, slack: 0 };
    for (const slot of [...this.made.keys()]) if (!wanted.has(slot)) this.drop(slot);
  }

  pose(pose: Pose, swing = 0) {
    this.doll.pose(pose);
    if (!this.held) return;
    // A bag hangs straight down from the hand, whatever the arm does, with a little swing.
    this.doll.group.updateMatrixWorld(true);
    const { group } = this.held;
    const grip = this.doll.joint("finger3-1.R");
    const tip = this.doll.joint("finger3-2.R");
    const spot = new Vector3().setFromMatrixPosition(grip.matrixWorld).lerp(new Vector3().setFromMatrixPosition(tip.matrixWorld), 0.6);
    group.position.copy(this.doll.group.worldToLocal(spot));
    group.quaternion.copy(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), pose.hips.turn)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), swing));
  }
  dispose() { for (const slot of [...this.made.keys()]) this.drop(slot); this.doll.group.removeFromParent(); this.doll.skeleton.dispose(); }

  private drop(slot: string) {
    const now = this.made.get(slot);
    if (!now) return;
    now.mesh.removeFromParent();
    now.mesh.traverse((part) => { if (part instanceof Solid) { (part.geometry as BufferGeometry).dispose(); (part.material as MeshPhysicalMaterial).dispose(); } });
    this.made.delete(slot);
  }
  /** Where every point is with the arms down, for the patterns. */
  private measure(shape: BufferGeometry, { points, normals, joints, weights }: Mesh) {
    const [spot, facing] = [new Float32Array(points.length), new Float32Array(points.length)];
    const [p, n, sumP, sumN] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const turns = this.plumb.map((m) => new Matrix3().setFromMatrix4(m));
    for (let i = 0; i < points.length / 3; i++) {
      sumP.set(0, 0, 0); sumN.set(0, 0, 0);
      for (let k = 0; k < 4; k++) { const w = weights[i * 4 + k]; if (!w) continue; const j = joints[i * 4 + k]; sumP.addScaledVector(p.fromArray(points, i * 3).applyMatrix4(this.plumb[j]), w); sumN.addScaledVector(n.fromArray(normals, i * 3).applyMatrix3(turns[j]), w); }
      sumP.toArray(spot, i * 3); sumN.normalize().toArray(facing, i * 3);
    }
    shape.setAttribute("spot", new BufferAttribute(spot, 3));
    shape.setAttribute("spotNormal", new BufferAttribute(facing, 3));
  }
}

/** Bags carried in the hand. The handle's top is at nought. */
function heldBag(id: string, material: MeshPhysicalMaterial, soft: boolean) {
  const group = new Group();
  const metal = new MeshPhysicalMaterial({ color: "#d8b45c", metalness: 1, roughness: 0.25 });
  const add = (shape: BufferGeometry, make = material, at: [number, number, number] = [0, 0, 0]) => {
    shape.translate(...at);
    shape.setAttribute("spot", shape.getAttribute("position").clone());
    shape.setAttribute("spotNormal", shape.getAttribute("normal").clone());
    const part = new Solid(shape, make);
    part.castShadow = part.receiveShadow = true;
    group.add(part);
  };
  const strap = (points: [number, number, number][], thick: number) => add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 40, thick, 8));
  /** A box whose sides swell, or draw in towards the top. */
  const box = (w: number, h: number, d: number, at: [number, number, number], top = 1, swell = 0.12) => {
    const shape = new BoxGeometry(w, h, d, 14, 14, 8);
    const p = shape.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i) / (w / 2), p.getY(i) / (h / 2), p.getZ(i) / (d / 2)];
      const round = 1 - 0.045 * (x * x * z * z + x * x * y * y + y * y * z * z);
      const k = (1 + (top - 1) * (y + 1) / 2) * round;
      p.setXYZ(i, (x * w / 2) * k, (y * h / 2) * round, (z * d / 2) * k * (1 + swell * (1 - x * x) * (1 - y * y)));
    }
    shape.computeVertexNormals();
    add(shape, material, at);
  };
  if (id === "tote") { box(0.1, 0.25, 0.3, [0, -0.31, 0], 1.08, 0.05); for (const x of [-0.04, 0.04]) strap([[x, -0.2, -0.09], [x * 0.6, -0.06, -0.06], [0, 0.005, 0], [x * 0.6, -0.06, 0.06], [x, -0.2, 0.09]], 0.006); }
  if (id === "clutch") { box(0.045, 0.14, 0.25, [0, -0.03, 0.03], 1, 0.3); add(new CylinderGeometry(0.012, 0.012, 0.012, 20).rotateZ(Math.PI / 2), metal, [-0.034, -0.04, 0.03]); }
  if (id === "bucket-bag") { const body = new CylinderGeometry(0.105, 0.085, 0.22, 40, 10, false); add(body, material, [0, -0.29, 0]); strap([[0, -0.19, -0.1], [0, -0.06, -0.07], [0, 0.005, 0], [0, -0.06, 0.07], [0, -0.19, 0.1]], 0.008); add(new CylinderGeometry(0.108, 0.108, 0.012, 40, 1, true), metal, [0, -0.2, 0]); }
  if (id === "suitcase") { box(0.15, 0.3, 0.42, [0, -0.2, 0], 1, 0.02); strap([[0, -0.05, -0.06], [0, -0.005, -0.045], [0, 0.003, 0], [0, -0.005, 0.045], [0, -0.05, 0.06]], 0.009); for (const z of [-0.12, 0.12]) { add(new BoxGeometry(0.156, 0.304, 0.022), metal.clone(), [0, -0.2, z]); (group.children.at(-1) as Solid).material = new MeshPhysicalMaterial({ color: new Color(material.color).multiplyScalar(0.55), roughness: 0.5 }); } }
  if (soft) material.roughness = 0.3;
  return group;
}
