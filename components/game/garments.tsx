import type { CoatCut, LegCut, Neck, ShoeCut, SkirtCut, TopCut } from "@/lib/game/clothes";
import { armOf, bend, type Frame, halfAt, legOf, limb, line, mirrored, outline, type P, type Pose, side } from "@/lib/game/shape";
import { type Cloth, Piece, Seam } from "./cloth";

/* Clothes, cut from the figure's own measurements. Each takes a cut from the wardrobe, so a new item needs no new drawing. */

export type Fit = { frame: Frame; pose: Pose; prefix: string };
type Cut<T> = Fit & { cut: T; cloth: Cloth; shine?: boolean };

const around = (n: number, make: (t: number) => P): P[] => Array.from({ length: n + 1 }, (_, i) => make(i / n));
/** The right half of a neckline, from the middle out to the shoulder. */
const necklines: Record<Exclude<Neck, "strap" | "off">, P[]> = {
  crew: around(6, (t) => [200 + 24 * Math.sin((t * Math.PI) / 2), 194 - 20 * (1 - Math.cos((t * Math.PI) / 2))]),
  collar: around(4, (t) => [200 + 20 * t, 200 - 28 * t]),
  high: around(4, (t) => [200 + 19 * t, 176 - 6 * t * t]),
  v: around(4, (t) => [200 + 25 * t, 244 - 70 * t]),
  square: [[200, 226], [229, 226], [234, 178]],
};

export function TopBody({ cut, cloth, frame, prefix, shine }: Cut<TopCut>) {
  const { neck, sleeve, loose, hem, flare = 0, detail } = cut;
  const width = (y: number) => halfAt(frame, y) + loose * Math.min(1, 0.45 + (y - 238) / 180) + flare * Math.max(0, (y - 330) / 80);
  const below = side(242, hem, width);
  const bare = neck === "strap" || neck === "off";
  const chest = frame.chest + 2;
  const top: P[] = bare
    ? neck === "strap" ? [...around(6, (t) => [200 + (chest - 8) * t, 240 - 18 * Math.sin((t * Math.PI) / 1.6)] as const)] : [...around(6, (t) => [200 + (frame.shoulder + 1) * t, 224 - 12 * t * t] as const), [200 + frame.shoulder - 2, 232]]
    : [...necklines[neck], [200 + frame.shoulder - (sleeve ? 6 : 13), 188], ...(sleeve ? [] : [[200 + frame.chest - 5, 214] as const])];
  const d = mirrored([...top, ...below]);
  const w = width(hem);
  return (
    <>
      {neck === "strap" && [-1, 1].map((way) => <path key={way} d={line([[200 + way * (chest - 17), 226], [200 + way * 30, 180]])} stroke={cloth.hex} strokeWidth="3.4" fill="none" />)}
      <Piece d={d} cloth={cloth} prefix={prefix} shine={shine} />
      <Seam soft d={`M${200 - frame.chest + 6} 252Q${200 - 14} 268 194 262M${200 + frame.chest - 6} 252Q${200 + 14} 268 206 262`} />
      {!bare && hem > 380 && <Seam soft d={`M${200 - frame.waist + 2} 330q10 8 22 5M${200 + frame.waist - 2} 338q-10 8 -20 4`} />}
      {neck === "high" && <><path d="M181 174Q200 183 219 174L217 146Q200 154 183 146Z" fill={cloth.fill} stroke="#000" strokeOpacity=".22" /><Seam soft d="M182 163Q200 171 218 163" /></>}
      {neck === "crew" && <Seam cloth={cloth} soft d="M176 177Q182 199 200 200Q218 199 224 177" width={2} />}
      {neck === "collar" && <>{[-1, 1].map((way) => <path key={way} d={outline([[200 + way * 19, 166], [200, 199], [200 + way * 15, 221], [200 + way * 33, 186]])} fill={cloth.hex} stroke="#000" strokeOpacity=".35" />)}</>}
      {detail === "buttons" && <><Seam d={`M200 204V${hem}`} cloth={cloth} soft />{Array.from({ length: Math.floor((hem - 214) / 30) }, (_, i) => <circle key={i} cx="200" cy={222 + i * 30} r="2.4" fill={cloth.on} />)}</>}
      {detail === "ribs" && <>{hem > 340 && <Seam cloth={cloth} soft d={Array.from({ length: 13 }, (_, i) => `M${200 - w + 5 + (i * (w - 5)) / 6} ${hem - 15}v13`).join("")} />}<Seam soft d={[-28, -10, 10, 28].map((x) => `M${200 + x} 214Q${200 + x * 1.1} 300 ${200 + x} ${hem - 18}`).join("")} width={2.6} /></>}
      {detail === "logo" && <g fill="none" stroke={cloth.on} strokeWidth="4" strokeLinejoin="round"><path d="M178 262L189 240L200 262L211 240L222 262" /></g>}
      {detail === "wrap" && <Seam cloth={cloth} d={`M222 180Q206 262 ${200 - frame.waist} 326`} soft width={2} />}
      {detail === "bow" && <g fill={cloth.hex} stroke="#000" strokeOpacity=".3"><path d="M200 196Q170 176 168 198Q170 218 200 200Q230 218 232 198Q230 176 200 196Z" /><path d="M197 200L184 256L198 250L200 204L204 250L217 254L203 200Z" /><circle cx="200" cy="199" r="6" /></g>}
    </>
  );
}

export function Sleeves({ cut: { sleeve, loose, puff }, cloth, frame, pose, prefix, off = false, cuffs = true }: Fit & { cut: { sleeve: number; loose: number; puff?: boolean }; cloth: Cloth; off?: boolean; cuffs?: boolean }) {
  if (!sleeve) return null;
  return ([0, 1] as const).map((which) => {
    const arm = armOf(pose, frame, which);
    const path = bend(arm, sleeve * 0.96);
    const room = 3.5 + loose * 0.42;
    const base = 16.5 * frame.arm;
    const end = sleeve > 0.9 ? 9 * frame.arm + room * 0.75 : base * (1 - sleeve * 0.32) + room;
    const d = limb(off ? path.map(([x, y], i): P => (i ? [x, y] : [x, y + 14])) : path, puff ? [[0, base - 9], [0.09, base + 3], [0.35, base + room + 9], [0.86, end + 9], [1, end - 2]] : [[0, base - 5], [0.08, base + 1], [0.3, base + room * 0.8], [1, end]]);
    const tip = path[path.length - 1];
    const [bx, by] = arm[1];
    return (
      <g key={which}>
        <Piece d={d} cloth={cloth} prefix={prefix} />
        {sleeve > 0.6 && <Seam soft d={`M${bx - 9} ${by - 5}q8 7 17 3M${bx - 7} ${by + 7}q7 4 13 0`} />}
        {sleeve > 0.9 && cuffs && <Seam soft width={2} d={line([[tip[0] - end * 0.8, tip[1] - 11], [tip[0] + end * 0.8, tip[1] - 11]])} />}
      </g>
    );
  });
}

export function Skirt({ cut, cloth, frame, pose, prefix, band = true, shine }: Cut<SkirtCut> & { band?: boolean }) {
  const { hem, flare, detail } = cut;
  const long = (hem - 440) / 400;
  const drift = pose.swing * (0.35 + long) * (flare < 8 ? 0.45 : 1);
  // A knee coming forward pushes the cloth out on its side.
  const [left, right] = pose.lift.map((lift) => lift * 9);
  const wide = (y: number) => (y < 412 ? halfAt(frame, y) + 3 + Math.max(0, flare) * 0.12 * ((y - 326) / 86) : frame.hip + 3 + Math.max(0, flare) * 0.12 + (flare * 0.9) * ((y - 412) / (hem - 412)));
  const at = (y: number, way: 1 | -1): P => { const t = Math.max(0, (y - 400) / (hem - 400)); return [200 + way * (wide(y) + (way < 0 ? left : right) * t) + drift * t * t, y]; };
  const heights = Array.from({ length: 24 }, (_, i) => 326 + ((hem - 326) * i) / 23);
  const [l, r] = [at(hem, -1), at(hem, 1)];
  const waves = flare > 20 ? Math.round(flare / 9) : 1;
  const edge: P[] = around(waves * 6, (t) => [r[0] + (l[0] - r[0]) * t, hem + 7 * Math.sin(t * Math.PI) + (flare > 20 ? 4 * Math.sin(t * Math.PI * 2 * waves) : 0)]).slice(1, -1);
  const d = outline([...heights.map((y) => at(y, 1)), ...edge, ...heights.map((y) => at(y, -1)).reverse()]);
  const mid = (y: number, share: number): P => { const [a, b] = [at(y, -1), at(y, 1)]; return [a[0] + (b[0] - a[0]) * share, y]; };
  const down = (share: number, from: number, to = hem) => line([mid(from, 0.5 + (share - 0.5) * 0.85), mid((from + to) / 2, share), mid(to - 1, share)]);
  return (
    <>
      <Piece d={d} cloth={cloth} prefix={prefix} shine={shine} />
      {detail === "pleats" ? <Seam d={Array.from({ length: 9 }, (_, i) => down((i + 1) / 10, 346)).join("")} soft width={2.2} /> : flare > 12 && <Seam d={[0.2, 0.38, 0.62, 0.82].map((share, i) => down(share, 400 + i * 16)).join("")} soft width={2.4} />}
      {detail === "tiers" && [0.36, 0.68].map((t) => { const y = 326 + (hem - 326) * t; const [a, b] = [at(y, -1), at(y, 1)]; return <Seam key={t} soft width={3} d={`M${a[0]} ${y}Q${(a[0] + b[0]) / 2} ${y + 14} ${b[0]} ${y}`} />; })}
      {detail === "slit" && <path d={outline([mid(hem - 150 - long * 60, 0.72), mid(hem + 4, 0.8), mid(hem + 5, 0.66)])} fill="#000" fillOpacity=".34" />}
      {detail === "buttons" && <><Seam soft cloth={cloth} d={down(0.5, 344)} />{Array.from({ length: Math.floor((hem - 360) / 34) }, (_, i) => { const [x, y] = mid(360 + i * 34, 0.5); return <circle key={i} cx={x} cy={y} r="2.8" fill={cloth.on} />; })}</>}
      {band && <path d={mirrored(side(322, 338, (y) => halfAt(frame, y) + 3.5))} fill={cloth.hex} stroke="#000" strokeOpacity=".3" />}
    </>
  );
}

export function Trousers({ cut, cloth, frame, pose, prefix }: Cut<LegCut>) {
  const { length, thigh, knee, end, detail } = cut;
  const seat = mirrored([...side(324, 414, (y) => halfAt(frame, y) + 3), [200, 458]]).replace(/-?[\d.]+ -?[\d.]+/g, (pair) => { const [x, y] = pair.split(" ").map(Number); const t = Math.max(0, (y - 324) / 100); return `${(x + pose.shift * t).toFixed(1)} ${(y + pose.bob * t).toFixed(1)}`; });
  const legs = ([0, 1] as const).map((which) => {
    const joints = legOf(pose, frame, which);
    // It starts a little above the hip, so it runs on from the seat without a step.
    const path = bend([[joints[0][0], joints[0][1] - 14], joints[1], joints[2]], length);
    const slim = 1 - pose.lift[which] * 0.12;
    const at = length > 0.6 ? [[0, thigh * frame.leg * 0.8], [0.1, thigh * frame.leg * 0.93], [0.2, thigh * frame.leg * 0.94], [0.52, knee * frame.leg * slim * 0.92], [1, end * (0.6 + frame.leg * 0.4) * slim]] as [number, number][] : [[0, thigh * frame.leg * 0.8], [0.25, thigh * frame.leg * 0.95], [1, end * frame.leg]] as [number, number][];
    return { which, joints, path, d: limb(path, at), end: path[path.length - 1] };
  });
  // The leg that is behind goes first, so the one carrying the weight covers it.
  legs.sort((a, b) => pose.lift[b.which] - pose.lift[a.which]);
  return (
    <>
      {legs.map(({ which, d, path, joints, end: [x, y] }) => (
        <g key={which}>
          <Piece d={d} cloth={cloth} prefix={prefix} />
          {pose.lift[which] > 0.02 && <path d={d} opacity={pose.lift[which] * 0.2} />}
          {detail === "crease" && <Seam soft d={line(path.slice(2))} width={2} />}
          {length > 0.6 && <Seam soft d={`M${joints[1][0] - 13} ${joints[1][1] - 3}q12 9 25 2`} />}
          {detail === "cuff" && <Seam soft width={2.4} d={`M${x - end} ${y - 13}h${end * 2}M${x - end * 0.5} ${y - 11}v9M${x} ${y - 11}v9M${x + end * 0.5} ${y - 11}v9`} />}
        </g>
      ))}
      <path d={seat} fill={cloth.fill} />
      <path d={seat} fill={`url(#${prefix}-form)`} opacity=".45" />
      <path d={mirrored(side(322, 338, (y) => halfAt(frame, y) + 4))} fill={cloth.fill} stroke="#000" strokeOpacity=".3" />
      <Seam soft d={`M${200 + pose.shift * 0.2} 338V${392}M${200 + pose.shift} 448l-12 -14M${200 + pose.shift} 448l12 -14`} />
      {detail === "pockets" && <Seam cloth={cloth} soft d={`M${200 - frame.waist + 8} 340Q${200 - frame.waist + 10} 366 ${200 - frame.hip - 1} 370M${200 + frame.waist - 8} 340Q${200 + frame.waist - 10} 366 ${200 + frame.hip + 1} 370`} />}
    </>
  );
}

/** Behind everything: the lining and back of a coat, which shows between its open sides. */
export const CoatBack = ({ cut, cloth, frame, pose }: Omit<Cut<CoatCut>, "prefix">) => {
  const wide = coatWidth(cut, frame);
  const d = mirrored([[200, 186], ...side(196, cut.hem - 8, (y) => wide(y) - 6)]);
  return <g transform={`skewX(${-pose.swing * 0.12})`} style={{ transformOrigin: "200px 330px" }}><path d={d} fill={cloth.hex} /><path d={d} opacity=".5" /></g>;
};
const coatWidth = ({ loose, flare }: CoatCut, frame: Frame) => (y: number) => (y < 412 ? halfAt(frame, Math.max(y, 236)) + loose * (y < 250 ? 0.7 : 1) + (y > 300 ? 3 : 0) : frame.hip + loose + 3 + flare * ((y - 412) / 200));

export function CoatFront({ cut, cloth, frame, pose, prefix, shine }: Cut<CoatCut>) {
  const { hem, gap, collar, detail } = cut;
  const wide = coatWidth(cut, frame);
  const long = Math.max(0, (hem - 440) / 300);
  return (
    <>
      {([-1, 1] as const).map((way) => {
        const drift = (y: number) => (y > 420 ? (pose.swing * long * (y - 420)) / Math.max(60, hem - 420) : 0);
        const inner = (y: number) => 200 + way * (y < 250 ? Math.max(gap * 0.6, 26 - (y - 176) * 0.3) : gap * 0.6 + Math.max(0, y - 340) * 0.03 * (gap / 14)) + drift(y);
        const outer = side(242, hem, wide).map(([x, y]): P => [200 + way * (x - 200) + drift(y), y]);
        const inside = side(180, hem, () => 0).map(([, y]): P => [inner(y), y]);
        const d = outline([[200 + way * 22, 172], [200 + way * (frame.shoulder - 3), 187], ...outer, ...inside.reverse()]);
        const buttons = detail === "buttons" ? Math.min(6, Math.floor((hem - 250) / 44)) : 0;
        return (
          <g key={way}>
            <Piece d={d} cloth={cloth} prefix={prefix} shine={shine} />
            {detail === "quilt" && <Seam soft width={4} d={Array.from({ length: Math.floor((hem - 210) / 34) }, (_, i) => { const y = 218 + i * 34; return `M${inner(y)} ${y}Q${200 + way * wide(y) * 0.6} ${y + 9} ${200 + way * (y < 245 ? frame.chest : wide(y))} ${y - 2}`; }).join("")} />}
            {detail === "zip" && <path d={line(inside)} stroke="#c9ccd2" strokeWidth="3" strokeDasharray="2 2" fill="none" />}
            {way === 1 && Array.from({ length: buttons }, (_, i) => <circle key={i} cx={inner(260 + i * 44) + 9} cy={264 + i * 44} r="4" fill={cloth.on} stroke="#000" strokeOpacity=".3" />)}
            {hem > 380 && <Seam soft width={2.2} d={`M${200 + way * (gap * 0.6 + 14)} 392h${way * 28}`} />}
            {collar === "lapel" && <path d={outline([[200 + way * 16, 166], [200 + way * 36, 178], [200 + way * 44, 222], [200 + way * 32, 226], [inner(286), 286], [200 + way * 12, 200]])} fill={cloth.hex} stroke="#000" strokeOpacity=".4" />}
            {collar === "stand" && <path d={outline([[200 + way * 26, 184], [200 + way * 27, 146], [200 + way * 9, 152], [inner(214), 214]])} fill={cloth.hex} stroke="#000" strokeOpacity=".3" />}
            {collar === "hood" && <path d={`M${200 + way * 14} 160Q${200 + way * 46} 158 ${200 + way * 44} 190Q${200 + way * 28} 208 ${inner(220)} 220Q${200 + way * 22} 190 ${200 + way * 14} 160Z`} fill={cloth.hex} stroke="#000" strokeOpacity=".35" />}
            {collar === "fur" && <g fill={cloth.hex} stroke="#000" strokeOpacity=".16">{([[17, 160], [30, 172], [38, 190], [36, 210], [33, 230], [28, 250], [23, 268]] as const).map(([x, y]) => <circle key={y} cx={200 + way * x} cy={y} r="14" />)}</g>}
            {collar === "fur" && Array.from({ length: 26 }, (_, i) => { const [x, y] = [200 + way * (26 + ((i * 37) % (frame.chest + 8))), 176 + i * ((hem - 190) / 26)]; return <Seam key={i} soft width={5} d={`M${x} ${y}q${way * 5} 8 ${way * -3} 17`} />; })}
          </g>
        );
      })}
      {detail === "belt" && <g><path d={mirrored(side(326, 342, (y) => wide(y) + 1))} fill={cloth.hex} stroke="#000" strokeOpacity=".45" /><path d="M190 322h20v24h-20z" fill="none" stroke={cloth.on} strokeWidth="3" /><path d="M210 338l10 58 11 -3 -12 -56z" fill={cloth.hex} stroke="#000" strokeOpacity=".4" /></g>}
    </>
  );
}

/** A shoe, seen from the front. Boots carry on up the leg. */
export function Shoe({ cut, cloth, frame, pose, prefix, which, skin }: Omit<Cut<ShoeCut>, "shine"> & { which: 0 | 1; skin: string }) {
  const { shaft, sole, toe, heel, open, detail } = cut;
  const joints = legOf(pose, frame, which);
  const [x, y] = joints[2];
  const lift = pose.lift[which];
  const way = which ? 1 : -1;
  const length = (heel ? 46 : 36) * (1 - lift * 0.35);
  const w = toe === "point" ? 13 : 16;
  const foot = toe === "point" ? `M${-w + 2} -6L${w - 2} -6Q${w + 2} ${length * 0.5} 4 ${length}Q0 ${length + 3} -4 ${length}Q${-w - 2} ${length * 0.5} ${-w + 2} -6Z` : `M${-w + 3} -6L${w - 3} -6Q${w + 5} ${length * 0.55} ${w} ${length - 2}Q0 ${length + 5} ${-w} ${length - 2}Q${-w - 5} ${length * 0.55} ${-w + 3} -6Z`;
  const calf = shaft ? limb(bend([joints[2], [joints[2][0] * 0.55 + joints[1][0] * 0.45, joints[2][1] * 0.55 + joints[1][1] * 0.45], joints[1]], Math.min(1, shaft / 192)), shaft > 100 ? [[0, 14], [0.7, 21 * frame.leg + (detail === "band" ? 4 : 0)], [1, 20 * frame.leg + (detail === "band" ? 5 : 1)]] : [[0, 14], [1, 14 * (0.5 + frame.leg * 0.5) + 2]]) : null;
  const top = shaft ? y - shaft * (1 - lift * 0.4) : y;
  return (
    <g>
      <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${way * -7}) `}>
        {sole > 0 && <path d={`M${-w - 1} ${length - 6}Q0 ${length + 3} ${w + 1} ${length - 6}L${w + 1} ${length + sole * (1 - lift * 0.5) - 2}Q0 ${length + sole + 4} ${-w - 1} ${length + sole * (1 - lift * 0.5) - 2}Z`} fill={detail === "laces" ? "#f1efeb" : "#2a211d"} stroke="#000" strokeOpacity=".3" />}
        <path d={foot} fill={open ? skin : cloth.fill} stroke="#000" strokeOpacity=".35" />
        {!open && <path d={foot} fill={`url(#${prefix}-form)`} />}
        {!shaft && !open && <path d={`M${-w + 5} -7Q0 ${heel ? 20 : 12} ${w - 5} -7Z`} fill={skin} />}
        {open && <g fill="none" stroke={cloth.hex} strokeWidth="6"><path d={`M${-w} ${length * 0.72}Q0 ${length * 0.5} ${w} ${length * 0.72}M${-w + 1} ${length * 0.2}Q0 ${length * 0.02} ${w - 1} ${length * 0.2}`} /></g>}
        {detail === "laces" && <path d={`M-7 ${length * 0.24}L7 ${length * 0.34}M7 ${length * 0.24}L-7 ${length * 0.34}M-7 ${length * 0.46}L7 ${length * 0.56}M7 ${length * 0.46}L-7 ${length * 0.56}`} stroke={cloth.on} strokeWidth="2" />}
        {detail === "bar" && <path d={`M${-w} ${length * 0.5}Q0 ${length * 0.34} ${w} ${length * 0.5}`} stroke={cloth.on} strokeOpacity=".7" strokeWidth="4" fill="none" />}
      </g>
      {calf && <><path d={calf} fill={cloth.fill} stroke="#000" strokeOpacity=".3" /><path d={calf} fill={`url(#${prefix}-form)`} /></>}
      {calf && detail === "band" && <path d={`M${joints[2][0] * 0.4 + joints[1][0] * 0.6 - 21} ${top + 12}h42`} stroke={cloth.on} strokeWidth="5" strokeOpacity=".8" />}
    </g>
  );
}
