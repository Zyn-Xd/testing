import type { ReactNode } from "react";
import type { ExtraCut, HatCut } from "@/lib/game/clothes";
import type { Hair } from "@/lib/game/look";
import { armOf, bend, type Frame, halfAt, legOf, limb, line, mirrored, type P, type Pose, side } from "@/lib/game/shape";
import type { Cloth } from "./cloth";

/* The person under the clothes. They always wear a plain vest and shorts, so nobody is ever undressed. */

const UNDER = "#7d7f86";
type Body = { frame: Frame; pose: Pose; skin: string };

export function Legs({ frame, pose, skin }: Body) {
  const order = ([0, 1] as const).toSorted((a, b) => pose.lift[b] - pose.lift[a]);
  return order.map((which) => {
    const joints = legOf(pose, frame, which);
    const path = bend(joints);
    const d = limb(path, [[0, 27 * frame.leg], [0.46, 16.5 * frame.leg], [0.52, 15.5 * frame.leg], [0.68, 17.5 * frame.leg], [1, 9]]);
    const [kx, ky] = joints[1];
    return <g key={which}><path d={d} fill={skin} /><path d={d} opacity={0.06 + pose.lift[which] * 0.22} /><path d={`M${kx - 8} ${ky + 4}q8 5 16 0`} stroke="#000" strokeOpacity=".16" strokeWidth="1.6" fill="none" /><path d={limb(bend(joints, 0.3), [[0, 28 * frame.leg], [1, 25 * frame.leg]])} fill={UNDER} /></g>;
  });
}
export function Torso({ frame, skin, vest }: Omit<Body, "pose"> & { vest: boolean }) {
  return (
    <>
      <path d={mirrored([[200, 120], [213, 122], [213, 158], [222, 172], [200 + frame.shoulder - 10, 184], [200 + frame.shoulder - 2, 198], ...side(238, 440, (y) => halfAt(frame, y))])} fill={skin} />
      <path d="M187 140Q200 158 213 140L213 152Q200 170 187 152Z" opacity=".16" />
      <path d="M176 190Q188 188 196 194M224 190Q212 188 204 194" stroke="#000" strokeOpacity=".18" strokeWidth="1.6" fill="none" />
      {vest && <path d={mirrored([[200, 236], [222, 226], [228, 186], [234, 186], [200 + frame.chest - 3, 226], ...side(242, 452, (y) => halfAt(frame, y))])} fill={UNDER} />}
    </>
  );
}
export function Arms({ frame, pose, skin, gloves }: Body & { gloves?: Cloth }) {
  return ([0, 1] as const).map((which) => {
    const joints = armOf(pose, frame, which);
    const path = bend(joints);
    const [x, y] = joints[2];
    const [ex, ey] = joints[1];
    const turn = (Math.atan2(x - ex, y - ey) * -180) / Math.PI;
    const hand = "M-5 -6Q-9 6 -7 14Q-5 28 1 30Q7 27 7 14Q8 4 5 -6Z";
    const thumb = which ? "M-5 0Q-13 8 -10 18Q-6 16 -4 8Z" : "M5 0Q13 8 10 18Q6 16 4 8Z";
    return (
      <g key={which}>
        <path d={limb(path, [[0, 6], [0.09, 14.5 * frame.arm], [0.5, 10.5 * frame.arm], [0.62, 10.5 * frame.arm], [1, 6.2]])} fill={skin} />
        <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`} fill={gloves?.hex ?? skin} stroke="#000" strokeOpacity=".14"><path d={thumb} /><path d={hand} /></g>
        {gloves && <path d={limb(path.slice(Math.floor(path.length * 0.42)), [[0, 12 * frame.arm], [1, 7.4]])} fill={gloves.fill} stroke="#000" strokeOpacity=".25" />}
      </g>
    );
  });
}

export function Face({ skin, brow }: { skin: string; brow: string }) {
  return (
    <>
      <path d="M170 84Q168 112 180 132Q190 146 200 147Q210 146 220 132Q232 112 230 84Q229 44 200 44Q171 44 170 84Z" fill={skin} />
      {[-1, 1].map((way) => (
        <g key={way} transform={`translate(${200 + way * 14} 92) scale(${way} 1)`}>
          <path d="M-7.5 1Q0 -6 8.5 -1Q1 5 -7.5 1Z" fill="#fff" /><circle cx=".5" r="3.4" fill="#2b1a12" /><circle cx="1.6" cy="-1.2" r="1" fill="#fff" />
          <path d="M-8 1Q0 -7 9.5 -2" stroke="#1b1210" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M-8 -11Q1 -16 10 -10" stroke={brow} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <ellipse cx="6" cy="16" rx="7" ry="4.5" fill="#d1493f" opacity=".13" />
          <ellipse cx="17" cy="4" rx="4" ry="8" fill={skin} />
        </g>
      ))}
      <path d="M201 92Q205 106 203 111Q199 114 196 112" stroke="#000" strokeOpacity=".3" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M190 125Q196 121 200 123Q204 121 210 125Q205 132 200 132Q195 132 190 125Z" fill="#a8423f" fillOpacity=".85" />
      <path d="M190 125Q200 128 210 125" stroke="#000" strokeOpacity=".4" strokeWidth="1.2" fill="none" />
    </>
  );
}

const crown = "M169 92Q160 38 200 36Q240 38 231 92Q228 74 216 66Q198 74 184 66Q172 74 169 92Z";
type HairParts = { back?: (c: string) => ReactNode; front: (c: string) => ReactNode };
const blobs = (list: readonly (readonly [number, number, number])[]) => (c: string) => <g fill={c}>{list.map(([x, y, r]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} />)}</g>;
const ring = (n: number, rx: number, ry: number, r: number, from = 150, to = 390) => Array.from({ length: n }, (_, i) => { const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180; return [Math.round(200 + Math.cos(a) * rx), Math.round(84 + Math.sin(a) * ry), r] as const; });
const hairs: Record<Hair, HairParts> = {
  shaved: { front: (c) => <path d="M170 88Q162 42 200 42Q238 42 230 88Q226 60 200 58Q174 60 170 88Z" fill={c} opacity=".45" /> },
  crop: { front: (c) => <path d="M168 94Q156 34 200 32Q246 32 232 94Q230 78 226 70Q206 72 188 58Q180 72 172 74Q169 84 168 94Z" fill={c} /> },
  bob: { back: (c) => <path d="M158 90Q154 34 200 32Q246 34 242 90L246 142Q222 152 200 150Q178 152 154 142Z" fill={c} />, front: (c) => <path d="M168 88Q160 36 200 35Q240 36 232 88L240 140Q230 146 226 138Q228 100 224 74Q200 68 176 74Q172 100 174 138Q170 146 160 140Z" fill={c} /> },
  long: { back: (c) => <path d="M160 88Q154 32 200 32Q246 32 240 88L252 250Q200 266 148 250Z" fill={c} />, front: (c) => <path d="M200 38Q240 38 233 96Q230 74 200 46Q170 74 167 96Q160 38 200 38Z" fill={c} /> },
  waves: { back: (c) => <path d="M160 86Q150 32 200 32Q250 32 240 86Q262 112 248 142Q266 170 250 198Q262 226 240 246Q200 258 160 246Q138 226 150 198Q134 170 152 142Q138 112 160 86Z" fill={c} />, front: (c) => <path d="M212 38Q246 48 233 100Q236 74 210 52Q184 60 167 100Q152 34 212 38Z" fill={c} /> },
  afro: { back: blobs([[200, 66, 60], [158, 88, 34], [242, 88, 34], [172, 44, 36], [228, 44, 36]]), front: blobs(ring(9, 32, 40, 13, 196, 344)) },
  bun: { back: blobs([[200, 26, 21]]), front: (c) => <path d={crown} fill={c} /> },
  ponytail: { back: (c) => <path d="M218 40Q272 44 258 122Q262 178 240 214Q244 140 222 96Z" fill={c} />, front: (c) => <path d={crown} fill={c} /> },
  braids: { back: (c) => <g fill="none" stroke={c} strokeWidth="13" strokeLinecap="round" strokeDasharray="1 11">{[-1, 1].flatMap((way) => [30, 42].map((x) => <path key={way * x} d={`M${200 + way * (x - 6)} 80Q${200 + way * (x + 8)} 160 ${200 + way * x} 262`} />))}</g>, front: (c) => <><path d={crown} fill={c} /><path d="M200 40V66M186 42Q180 54 182 68M214 42Q220 54 218 68" stroke="#000" strokeOpacity=".3" strokeWidth="1.6" fill="none" /></> },
  curls: { back: blobs([...ring(12, 42, 50, 19, 120, 420), [160, 140, 18], [240, 140, 18], [200, 60, 46]]), front: blobs(ring(8, 30, 36, 12, 200, 340)) },
};
export const HairBack = ({ hair, colour }: { hair: Hair; colour: string }) => <>{hairs[hair].back?.(colour)}</>;
export const HairFront = ({ hair, colour }: { hair: Hair; colour: string }) => <>{hairs[hair].front(colour)}</>;

export function Hat({ kind, cloth, prefix }: { kind: HatCut; cloth: Cloth; prefix: string }) {
  const edge = { stroke: "#000", strokeOpacity: 0.32, strokeWidth: 1.2 };
  const shade = `url(#${prefix}-form)`;
  const twice = (d: string) => <><path d={d} fill={cloth.fill} {...edge} /><path d={d} fill={shade} /></>;
  switch (kind) {
    case "beret": return <>{twice("M160 66Q150 28 196 20Q258 18 250 52Q246 66 232 68Q200 56 168 70Z")}<path d="M206 20q2 -9 7 -10" stroke={cloth.hex} strokeWidth="4" fill="none" strokeLinecap="round" /></>;
    case "bucket": return <>{twice("M172 58Q172 24 200 24Q228 24 228 58Z")}{twice("M170 54Q200 66 230 54L246 82Q200 98 154 82Z")}</>;
    case "brim": return <>{twice("M172 60Q170 20 200 20Q230 20 228 60Z")}<path d="M171 50Q200 62 229 50L229 60Q200 72 171 60Z" fill={cloth.on} />{twice("M118 64Q200 40 282 64Q288 76 200 84Q112 76 118 64Z")}<path d="M174 60Q200 70 226 60" stroke="#000" strokeOpacity=".2" fill="none" /></>;
    case "beanie": return <>{twice("M168 68Q164 22 200 22Q236 22 232 68Z")}<path d="M165 60Q200 50 235 60L235 80Q200 70 165 80Z" fill={cloth.hex} {...edge} /><path d={[176, 188, 200, 212, 224].map((x) => `M${x} ${56 + Math.abs(x - 200) * 0.12}v18`).join("")} stroke="#000" strokeOpacity=".2" strokeWidth="2" /></>;
    case "cap": return <>{twice("M168 66Q166 24 200 24Q234 24 232 66Q200 56 168 66Z")}{twice("M168 64Q200 50 232 64Q240 82 200 80Q160 82 168 64Z")}<circle cx="200" cy="24" r="3" fill={cloth.hex} /></>;
    case "scarf": return <>{twice("M200 26Q250 28 238 96L228 140Q234 96 226 74Q200 56 174 74Q166 96 172 140L162 96Q150 28 200 26Z")}{twice("M176 136Q200 156 224 136L220 150Q208 158 203 156L214 184L200 172L186 184L197 156Q192 158 180 150Z")}</>;
  }
}

/** Things worn on the face, neck and waist. Gloves are drawn with the arms. */
export function Extra({ kind, cloth, frame, prefix }: { kind: ExtraCut; cloth: Cloth; frame: Frame; prefix: string }) {
  switch (kind) {
    case "sunglasses": return <><path d="M173 84H227" stroke={cloth.hex} strokeWidth="3" />{[-1, 1].map((way) => <g key={way}><path d={`M${200 + way * 4} 84Q${200 + way * 16} 80 ${200 + way * 29} 84Q${200 + way * 29} 104 ${200 + way * 17} 104Q${200 + way * 5} 104 ${200 + way * 4} 84Z`} fill={cloth.hex} /><path d={`M${200 + way * 9} 88l${way * 8} 0`} stroke="#fff" strokeOpacity=".5" strokeWidth="2.4" strokeLinecap="round" /></g>)}</>;
    case "glasses": return <g fill="#fff" fillOpacity=".14" stroke={cloth.hex} strokeWidth="2.8"><circle cx="186" cy="93" r="11.5" /><circle cx="214" cy="93" r="11.5" /><path d="M197.5 91q2.5 -2 5 0M174.5 91l-6 -2M225.5 91l6 -2" fill="none" /></g>;
    case "scarf": return <g fill={cloth.fill} stroke="#000" strokeOpacity=".3"><path d="M208 176L238 312L212 318L190 186Z" /><path d="M170 158Q200 180 230 158Q240 176 230 190Q200 212 170 190Q160 176 170 158Z" /><path d="M168 176Q200 196 232 174" fill="none" /><path d={Array.from({ length: 6 }, (_, i) => `M${214 + i * 4.6} ${318 - i}l1 11`).join("")} stroke={cloth.hex} strokeOpacity="1" strokeWidth="2.4" /></g>;
    case "pearls": return <g fill={cloth.hex} stroke="#000" strokeOpacity=".25" strokeWidth=".8">{Array.from({ length: 13 }, (_, i) => { const a = (Math.PI * (i + 0.5)) / 13; return <circle key={i} cx={200 - Math.cos(a) * 26} cy={168 + Math.sin(a) * 30} r="3.9" />; })}</g>;
    case "tie": return <g fill={cloth.fill} stroke="#000" strokeOpacity=".35"><path d="M192 190h16l-4 14h-8z" /><path d="M196 204h8l9 96 -13 16 -13 -16z" /></g>;
    case "hoops": return <g fill="none" stroke={cloth.hex} strokeWidth="3">{[-1, 1].map((way) => <circle key={way} cx={200 + way * 33} cy="117" r="10" />)}</g>;
    case "belt": return <><path d={mirrored(side(320, 340, (y) => halfAt(frame, y) + 8))} fill={cloth.fill} stroke="#000" strokeOpacity=".4" /><path d={mirrored(side(320, 340, (y) => halfAt(frame, y) + 8))} fill={`url(#${prefix}-form)`} /><rect x="188" y="316" width="24" height="28" rx="3" fill="none" stroke="#d9b45a" strokeWidth="4" /><path d="M200 330h12" stroke="#d9b45a" strokeWidth="3" /></>;
    case "gloves": return null;
  }
}

/** Where a bag hangs: from a hand, a shoulder or the back. */
export const handOf = (frame: Frame, pose: Pose): P => armOf(pose, frame, 0)[2];
export const strapAcross = (frame: Frame) => line([[200 + frame.shoulder - 22, 184], [200 - frame.hip - 6, 388]]);
