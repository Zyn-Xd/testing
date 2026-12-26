import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Scene, SpotLight, Sprite, SpriteMaterial, CanvasTexture, Vector3, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { Dressed } from "../body/dress.ts";
import { getPack } from "../body/pack.ts";
import { type Pose, standing } from "../body/pose.ts";
import { normalsOf } from "../body/fit.ts";
import type { Look } from "../look.ts";
import type { SetName } from "../shows.ts";
import { type Shot, views } from "./views.ts";
import { HIGH, LONG, makeSet, type Set3, throwAway, WIDE } from "./sets.ts";

/* The stage, lights, audience and camera. There's one for the whole game, and each screen borrows its canvas, so the model never has to load twice. */

const SEATS = 15;
export class Theatre {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(20, 1, 0.1, 160);
  private readonly key = new SpotLight("#fff", 200, 0, 0.34, 0.6, 1.6);
  private readonly rim = new SpotLight("#fff", 60, 0, 0.5, 0.8, 1.6);
  private readonly fill = new HemisphereLight("#fff", "#554", 1);
  private readonly front = new DirectionalLight("#fff", 0.4);
  private readonly pop = new PointLight("#eef3ff", 0, 9, 1.6);
  private readonly flash: Sprite;
  private readonly stage = new Group();
  private readonly crowd = new Group();
  private readonly mirror: Reflector | null;
  private readonly top: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private readonly watcher: ResizeObserver;
  private set: { name: SetName; made: Set3 } | null = null;
  private model: Dressed | null = null;
  private wanted: Promise<void> = Promise.resolve();
  private shot: Shot = views.all;
  private aimed: Shot = views.all;
  private began = performance.now();
  private frame = 0;
  private spin = 0;
  private spun = 0;
  private lastFlash = 0;
  readonly small: boolean;
  /** Called before every picture with the seconds since the last. */
  onFrame: ((seconds: number) => void) | null = null;

  constructor() {
    this.small = Math.min(innerWidth, innerHeight) < 600;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.canvas = this.renderer.domElement;
    this.canvas.style.cssText = "display:block;width:100%;height:100%";
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.small ? 2 : 1.75));
    this.renderer.toneMapping = NeutralToneMapping; // The one that leaves red red and navy navy.
    this.renderer.toneMappingExposure = 0.8;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    const make = new PMREMGenerator(this.renderer);
    this.scene.environment = make.fromScene(new RoomEnvironment(), 0.04).texture;
    make.dispose();

    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(this.small ? 1024 : 2048);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.012;
    this.key.shadow.radius = 5;
    this.key.shadow.camera.near = 2;
    this.key.shadow.camera.far = 14;
    this.front.position.set(-2, 2.5, 6);
    this.scene.add(this.key, this.key.target, this.rim, this.rim.target, this.fill, this.front, this.pop, this.stage, this.crowd);
    this.flash = new Sprite(new SpriteMaterial({ map: starburst(), blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false }));
    this.flash.scale.setScalar(1.7);
    this.scene.add(this.flash);

    const floor = new PlaneGeometry(WIDE * 2, LONG + 1.6);
    this.top = new Mesh(floor, new MeshStandardMaterial({ transparent: true }));
    this.top.rotation.x = -Math.PI / 2;
    this.top.position.set(0, HIGH, -LONG / 2 + 0.5);
    this.top.receiveShadow = true;
    // A real reflection under a floor that is almost solid. Phones do without.
    this.mirror = this.small ? null : new Reflector(floor, { textureWidth: 768, textureHeight: 768, clipBias: 0.003 });
    if (this.mirror) { this.mirror.rotation.copy(this.top.rotation); this.mirror.position.copy(this.top.position); this.mirror.position.y -= 0.004; this.stage.add(this.mirror); }
    const side = new Mesh(new BoxGeometry(WIDE * 2, HIGH - 0.01, LONG + 1.6), new MeshStandardMaterial({ color: "#17181b", roughness: 0.6 }));
    side.position.set(0, (HIGH - 0.01) / 2 - 0.004, this.top.position.z);
    const strip = new MeshBasicMaterial({ color: new Color("#ffffff").multiplyScalar(1.5) });
    for (const way of [-1, 1]) { const light = new Mesh(new BoxGeometry(0.025, 0.02, LONG + 1.6), strip); light.position.set(way * (WIDE + 0.004), HIGH - 0.02, this.top.position.z); this.stage.add(light); }
    this.stage.add(side, this.top);
    this.watcher = new ResizeObserver(() => this.resize());
    void this.seat();
  }

  /** Puts the canvas in a box on the page and starts drawing. Gives back how to stop. */
  show(host: HTMLElement) {
    host.appendChild(this.canvas);
    this.watcher.observe(host);
    this.resize();
    let last = performance.now();
    const draw = (now: number) => {
      this.frame = requestAnimationFrame(draw);
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      this.onFrame?.(seconds);
      this.draw(seconds);
    };
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(draw);
    return () => { if (this.canvas.parentElement !== host) return; cancelAnimationFrame(this.frame); this.watcher.disconnect(); this.canvas.remove(); this.onFrame = null; };
  }

  place(name: SetName) {
    if (this.set?.name === name) return;
    if (this.set) throwAway(this.set.made.group);
    const made = makeSet(name);
    this.set = { name, made };
    this.scene.add(made.group);
    this.scene.fog = new Fog(...made.fog);
    this.scene.environmentIntensity = made.around * 0.62;
    this.key.color.set(made.key.colour); this.key.intensity = made.key.power;
    this.rim.color.set(made.rim.colour); this.rim.intensity = made.rim.power;
    this.fill.color.set(made.fill.colour); this.fill.intensity = made.fill.power * 0.62;
    this.top.material.color.set(made.floor.colour);
    this.top.material.roughness = made.floor.rough;
    this.top.material.opacity = this.mirror ? 1 - made.floor.shine * 0.55 : 1;
    if (this.mirror) this.mirror.visible = made.floor.shine > 0.15;
    if (this.mirror && !this.mirror.visible) this.top.material.opacity = 1;
    this.crowd.traverse((part) => { if (part instanceof InstancedMesh) (part.material as MeshStandardMaterial).color.setScalar(made.crowd); });
  }

  /** Changes what the model wears. Quick changes one after another end with the last. */
  dress(look: Look) {
    const turn = (this.wanted = this.wanted.catch(() => undefined).then(async () => {
      if (this.wanted !== turn) return;
      if (this.model?.who === Dressed.key(look.person)) return this.model.wear(look);
      const next = await Dressed.make(look);
      this.model?.dispose();
      this.model = next;
      next.doll.group.position.y = HIGH;
      this.scene.add(next.doll.group);
      this.pose(standing);
    }));
    return turn;
  }
  pose(pose: Pose, swing = 0) {
    if (!this.model) return;
    this.model.pose(pose, swing);
    const z = pose.hips.z;
    this.key.position.set(1.5, HIGH + 4.9, z + 4.2); this.key.target.position.set(0, HIGH + 0.85, z);
    this.rim.position.set(-1.9, HIGH + 3.6, z - 3.4); this.rim.target.position.set(0, HIGH + 1.2, z);
    this.front.position.set(-2, 3, z + 6); this.front.target = this.key.target;
  }
  /** Turns the model on the spot, in radians. */
  turn(by: number) { this.spin += by; }
  face(way = 0) { this.spin = way + Math.round((this.spin - way) / (Math.PI * 2)) * Math.PI * 2; }
  get facing() { return this.spin; }

  /** Moves the camera, straight away or gently. On a tall narrow screen it steps back until the whole width fits. */
  look(shot: Shot, now = false) { this.aimed = shot; if (now) this.shot = shot; }
  /** One camera in the audience goes off. */
  snap(seat: number, z: number) {
    const way = seat % 2 ? 1 : -1;
    const at = new Vector3(way * (WIDE + 0.95), 1.35, Math.min(3, z + 1.5 + (seat % 5) * 0.55));
    this.flash.position.copy(at);
    this.pop.position.copy(at);
    this.lastFlash = performance.now();
  }

  /** The model from the front, small, for the lookbook. */
  photo() {
    const was = { shot: this.shot, spun: this.spun };
    this.shot = views.all;
    if (this.model) this.model.doll.group.rotation.y = 0;
    const made = this.picture(210, 280, "image/jpeg", 0.78);
    this.shot = was.shot;
    this.spun = was.spun;
    return made;
  }
  /** The picture as it is now, for saving. */
  picture(wide: number, high: number, type: string, quality?: number) {
    const was = { w: this.canvas.width, h: this.canvas.height, ratio: this.renderer.getPixelRatio() };
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(wide, high, false);
    this.aim(wide / high);
    this.renderer.render(this.scene, this.camera);
    const made = this.canvas.toDataURL(type, quality);
    this.renderer.setPixelRatio(was.ratio);
    this.renderer.setSize(was.w / was.ratio, was.h / was.ratio, false);
    this.resize();
    return made;
  }

  private draw(seconds: number) {
    if (!this.set) return;
    const ease = 1 - Math.exp(-seconds * 6);
    const near = (a: readonly number[], b: readonly number[]) => a.map((n, i) => n + (b[i] - n) * ease) as unknown as Shot["from"];
    this.shot = { from: near(this.shot.from, this.aimed.from), at: near(this.shot.at, this.aimed.at), fov: this.shot.fov + (this.aimed.fov - this.shot.fov) * ease };
    this.spun += (this.spin - this.spun) * (1 - Math.exp(-seconds * 10));
    if (this.model) this.model.doll.group.rotation.y = this.spun;
    this.set.made.tick?.((performance.now() - this.began) / 1000);
    const since = performance.now() - this.lastFlash;
    const bright = since < 160 ? 1 - since / 160 : 0;
    this.pop.intensity = bright * 26;
    this.flash.material.opacity = bright;
    this.aim(this.camera.aspect);
    this.renderer.render(this.scene, this.camera);
  }
  private aim(aspect: number) {
    const { from, at, fov } = this.shot;
    this.camera.position.set(from[0], from[1] + HIGH, from[2]);
    this.camera.aspect = aspect;
    // `fov` is for a picture three wide and four high or wider. Narrower than that, it opens up.
    this.camera.fov = aspect >= 0.62 ? fov : (Math.atan((Math.tan((fov * Math.PI) / 360) * 0.62) / aspect) * 360) / Math.PI;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(at[0], at[1] + HIGH, at[2]);
  }
  private resize() {
    const host = this.canvas.parentElement;
    if (!host?.clientWidth || !host.clientHeight) return;
    this.renderer.setSize(host.clientWidth, host.clientHeight, false);
    this.camera.aspect = host.clientWidth / host.clientHeight;
  }

  /** Two rows of people on each side. */
  private async seat() {
    const clothes = ["#23262b", "#a8323a", "#e9e6df", "#3b5b8c", "#2f5a48", "#30426b", "#8a8f96", "#d8a02f", "#6a4f86", "#4c5661"];
    const trousers = ["#1c1f25", "#2c3a55", "#44484f", "#23262b", "#5d6672"];
    const tones = ["#e3b795", "#b57c55", "#7a4b30", "#51301f", "#efcdb4"];
    const kinds = await Promise.all([1, 2, 3].map((n) => getPack<{ unit: number }>(`seat-${n}`))).catch(() => []);
    const spot = new Object3D();
    let n = 0;
    const seats = [-1, 1].flatMap((way) => [0, 1].flatMap((row) => Array.from({ length: SEATS }, (_, i) => ({ way, row, i, n: n++ }))));
    kinds.forEach((file, k) => {
      const here = seats.filter((seat) => (seat.n * 7 + seat.row) % 3 === k);
      const at = Float32Array.from(file.list("at"), (v) => v / file.unit / 10);
      const [index, kind] = [file.list("index"), file.list("kind")];
      const same = Uint16Array.from({ length: at.length / 3 }, (_, i) => i);
      const facing = normalsOf(at, same, index);
      // One shape for each part, so the clothes can be a different colour on everyone.
      [0, 1, 2, 3, 4].forEach((part) => {
        const some: number[] = [];
        for (let t = 0; t < index.length; t += 3) if (partOf(kind[index[t]], kind[index[t + 1]], kind[index[t + 2]]) === part) some.push(index[t], index[t + 1], index[t + 2]);
        const shape = new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3)).setAttribute("normal", new BufferAttribute(facing, 3)).setIndex(some);
        const mesh = new InstancedMesh(shape, new MeshStandardMaterial({ roughness: 0.9 }), here.length);
        here.forEach((seat, i) => {
          spot.position.set(seat.way * (WIDE + 0.95 + seat.row * 0.95), seat.row * 0.22 + 0.02, 1.9 - seat.i * 1.12 - seat.row * 0.5 + ((seat.n * 0.37) % 0.2));
          spot.rotation.set(0, seat.way * -Math.PI / 2 + ((seat.n * 0.61) % 0.5) - 0.25 + seat.way * 0.28, 0);
          spot.scale.setScalar(0.96 + ((seat.n * 0.31) % 0.1));
          spot.updateMatrix();
          mesh.setMatrixAt(i, spot.matrix);
          mesh.setColorAt(i, new Color(part === 4 ? "#17181b" : part === 3 ? trousers[(seat.n * 5 + k) % trousers.length] : part === 0 ? clothes[(seat.n * 3 + k) % clothes.length] : part === 1 ? tones[(seat.n * 2 + k) % tones.length] : ["#17120f", "#3a2419", "#6b4a2e", "#a98a5a"][(seat.n + k) % 4]));
        });
        mesh.frustumCulled = false;
        this.crowd.add(mesh);
      });
    });
    const bench = new MeshStandardMaterial({ color: "#2a2b2f", roughness: 0.7 });
    for (const way of [-1, 1]) for (const row of [0, 1]) { const seat = new Mesh(new BoxGeometry(0.42, 0.42 + row * 0.22, SEATS * 1.13), bench); seat.position.set(way * (WIDE + 1.05 + row * 0.95), (0.42 + row * 0.22) / 2, 1.9 - (SEATS - 1) * 0.56); this.crowd.add(seat); if (row) { const step = new Mesh(new BoxGeometry(1.1, 0.22, SEATS * 1.13), bench); step.position.set(way * (WIDE + 1.95), 0.11, seat.position.z); this.crowd.add(step); } }
    if (this.set) this.crowd.traverse((part) => { if (part instanceof InstancedMesh) (part.material as MeshStandardMaterial).color.setScalar(this.set!.made.crowd); });
  }
}

/** A triangle is whatever two of its corners are. */
const partOf = (a: number, b: number, c: number) => (b === c ? b : a);

function starburst() {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 128;
  const pen = sheet.getContext("2d")!;
  const glow = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, "#fff"); glow.addColorStop(0.12, "#fffd"); glow.addColorStop(0.35, "#cfe0ff44"); glow.addColorStop(1, "#cfe0ff00");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 128, 128);
  return new CanvasTexture(sheet);
}

let only: Theatre | null | undefined;
/** The one stage, or null when this browser can't draw in 3D. */
export function theatre() {
  if (only === undefined) { try { only = new Theatre(); } catch { only = null; } }
  return only;
}
