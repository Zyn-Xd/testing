import { memo, type ReactNode } from "react";
import type { SetName } from "@/lib/game/shows";

/* The catwalk and its sets. 600 wide and 800 high, and the sets carry on for 200 more on each side for wider screens. */

type Scene = { wall: [string, string]; floor: [string, string]; crowd: string; draw: () => ReactNode };
/** Spreads things about evenly but not in rows, and the same way every time. */
const spread = (n: number, wide: number, high: number) => Array.from({ length: n }, (_, i) => [((i * 0.618034) % 1) * wide, ((i * 0.754878) % 1) * high, i] as const);

const sets: Record<SetName, Scene> = {
  rain: { wall: ["#2c3b4d", "#5d7489"], floor: ["#7d93a5", "#33424f"], crowd: "#1c2732", draw: () => <><g fill="#22303e">{[-190, -96, 0, 92, 170, 262, 350, 436, 520, 604, 700].map((x, i) => <rect key={x} x={x} y={70 + ((i * 53) % 90)} width={i % 2 ? 80 : 92} height="300" />)}</g><g fill="#f0d58a" opacity=".55">{spread(76, 980, 210).map(([x, y, i]) => <rect key={i} x={x - 190} y={130 + y} width="7" height="10" />)}</g><path d={spread(150, 1020, 380).map(([x, y]) => `M${(x - 200).toFixed(0)} ${y.toFixed(0)}l-5 22`).join("")} stroke="#dbe8f2" strokeOpacity=".4" strokeWidth="1.6" /></> },
  snow: { wall: ["#8fb6d3", "#dbe9f2"], floor: ["#ffffff", "#b4cadb"], crowd: "#3a5268", draw: () => <><path d="M-220 360L-110 220L-20 330L90 170L170 270L290 90L400 250L480 170L600 320L700 210L820 360Z" fill="#6f93b0" /><path d="M90 170L128 216L104 210L86 226L62 218ZM290 90L346 172L316 160L292 186L262 158L238 166ZM480 170L528 226L498 218L474 236L452 206Z" fill="#fff" /><g fill="#2f5a4c">{[-150, -90, -40, 20, 66, 120, 460, 520, 570, 640, 700, 750].map((x) => <path key={x} d={`M${x} 290l24 74h-48z`} />)}</g><g fill="#fff" opacity=".9">{spread(100, 1000, 360).map(([x, y, i]) => <circle key={i} cx={x - 200} cy={y} r={1.6 + (i % 3)} />)}</g></> },
  sun: { wall: ["#f2a65a", "#f8dcae"], floor: ["#f2d6ae", "#b98350"], crowd: "#6b4326", draw: () => <><circle cx="300" cy="190" r="96" fill="#fff3d6" opacity=".85" /><path d="M-220 366V300Q-60 250 90 296T390 288T820 300V366Z" fill="#b9693a" /><path d="M-220 366V330Q40 296 260 334T820 326V366Z" fill="#8d4a2b" /><g stroke="#5e3220" strokeWidth="7">{[-70, 70, 530, 670].map((x) => <path key={x} d={`M${x} 366V96M${x - 32} 96h64M${x - 32} 116h64`} />)}</g></> },
  city: { wall: ["#3c4652", "#a7b0ba"], floor: ["#dcdfe3", "#6d7681"], crowd: "#252c34", draw: () => <><g fill="#59646f">{[-210, -112, -10, 84, 398, 500, 604, 706].map((x, i) => <rect key={x} x={x} y={i % 2 ? 40 : 96} width="96" height="330" />)}</g><g fill="#c9d3dc" opacity=".6">{[-210, -112, -10, 84, 398, 500, 604, 706].flatMap((x, b) => Array.from({ length: 21 }, (_, i) => <rect key={x * 100 + i} x={x + 12 + (i % 3) * 26} y={(b % 2 ? 60 : 116) + Math.floor(i / 3) * 34} width="18" height="20" />))}</g><rect x="196" y="60" width="188" height="310" fill="#e9edf0" opacity=".85" /></> },
  sea: { wall: ["#6cbbd9", "#d5eef2"], floor: ["#e9cf9f", "#b08a55"], crowd: "#60472a", draw: () => <><circle cx="452" cy="104" r="46" fill="#fff6d3" /><rect x="-220" y="250" width="1040" height="116" fill="#2d8fae" /><path d={[272, 296, 322, 344].map((y, i) => `M${-220 + i * 14} ${y}${"q20 -7 40 0t40 0".repeat(13)}`).join("")} stroke="#fff" strokeOpacity=".55" strokeWidth="2.6" fill="none" /><path d="M96 252V150L160 236H96M88 252H170L154 272H104Z" fill="#fff" stroke="#28566a" strokeWidth="3" /></> },
  garden: { wall: ["#a9d3b2", "#e8f3df"], floor: ["#9cc387", "#4c7a46"], crowd: "#35552f", draw: () => <><path d="M130 366V200Q130 70 300 70Q470 70 470 200V366" fill="none" stroke="#3f7348" strokeWidth="34" /><g>{Array.from({ length: 30 }, (_, i) => { const t = i / 29; const a = Math.PI * (1 + t); return [300 + Math.cos(a) * 170 + ((i * 7) % 20) - 10, Math.min(350, 210 + Math.sin(a) * 138 + (t < 0.12 || t > 0.88 ? 90 : 0)), i] as const; }).map(([x, y, i]) => <circle key={i} cx={x} cy={y} r={9 + (i % 4)} fill={["#eba0b5", "#fff", "#f0c0cf", "#d6638a"][i % 4]} />)}</g><g fill="#5d9560">{[-170, -110, -50, 10, 56, 540, 590, 650, 710, 770].map((x) => <circle key={x} cx={x} cy="330" r="52" />)}</g></> },
  night: { wall: ["#121526", "#333a63"], floor: ["#5a6294", "#1c2038"], crowd: "#0a0c17", draw: () => <><g fill="#fff">{spread(90, 1000, 300).map(([x, y, i]) => <circle key={i} cx={x - 200} cy={y} r={i % 5 ? 1.2 : 2.2} opacity={i % 2 ? 0.9 : 0.5} />)}</g><path d="M92 76a40 40 0 1 0 38 56a32 32 0 1 1 -38 -56Z" fill="#f4ecc9" /><g fill="none" stroke="#e8c56a" strokeWidth="2"><path d="M-300 62Q-150 132 0 62T300 62T600 62T900 62" /></g><g fill="#ffe6a0">{Array.from({ length: 27 }, (_, i) => { const t = (i % 8) / 8; return <circle key={i} cx={-225 + i * 37.5 - 75} cy={62 + (Math.floor(i / 8) % 2 ? -1 : 1) * 140 * t * (1 - t)} r="5" />; })}</g></> },
  gallery: { wall: ["#efeeec", "#d9d8d6"], floor: ["#c79b6d", "#7a5535"], crowd: "#3b332d", draw: () => <><g stroke="#2b2b2b" strokeWidth="5"><rect x="30" y="90" width="130" height="170" fill="#cf2e33" /><rect x="440" y="70" width="136" height="196" fill="#2f5fb3" /><rect x="218" y="60" width="164" height="120" fill="#efbe35" /></g><circle cx="95" cy="176" r="42" fill="#efbe35" /><path d="M452 250L508 100L564 250Z" fill="#fbe6e3" /><path d="M230 160q34 -84 70 -20t70 -40" stroke="#1f7f8c" strokeWidth="14" fill="none" strokeLinecap="round" /></> },
};
const HORIZON = 366;

/** Where someone stands when they're this far down the catwalk, from 0 at the back to 1 at the front. */
export const spotAt = (far: number) => ({ y: HORIZON + 26 + (752 - HORIZON - 26) * far, scale: 0.26 + 0.54 * far });

/** What doesn't move, kept apart so a walk doesn't draw it again sixty times a second. */
const Backdrop = memo(function Backdrop({ set, prefix }: { set: SetName; prefix: string }) {
  const { wall, floor, crowd, draw } = sets[set];
  return (
    <>
      <defs>
        <linearGradient id={`${prefix}-wall`} x2="0" y2="1"><stop stopColor={wall[0]} /><stop offset="1" stopColor={wall[1]} /></linearGradient>
        <linearGradient id={`${prefix}-floor`} x2="0" y2="1"><stop stopColor={floor[0]} /><stop offset="1" stopColor={floor[1]} /></linearGradient>
        <radialGradient id={`${prefix}-light`}><stop stopColor="#fff" stopOpacity=".75" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x="-600" width="1800" height={HORIZON} fill={`url(#${prefix}-wall)`} />
      {draw()}
      <rect x="-600" y={HORIZON - 2} width="1800" height="440" fill={crowd} />
      <path d={`M236 ${HORIZON - 2}H364L548 806H52Z`} fill={`url(#${prefix}-floor)`} />
      <path d={`M236 ${HORIZON - 2}L52 806M364 ${HORIZON - 2}L548 806`} stroke="#fff" strokeOpacity=".7" strokeWidth="4" />
    </>
  );
});

/** `prefix` has to be the stage's own on the page. `flash` lights one camera in the crowd. */
export function Stage({ set, prefix, flash = -1, far = 1, children }: { set: SetName; prefix: string; flash?: number; far?: number; children?: ReactNode }) {
  const { crowd } = sets[set];
  const people = [-1, 1].flatMap((way) => Array.from({ length: 7 }, (_, i) => { const t = (i / 6) ** 1.7; return { way, i, x: 300 + way * (112 + t * 250), y: HORIZON + 14 + t * 330, r: 9 + t * 33 }; }));
  const spot = spotAt(far);
  return (
    <>
      <Backdrop set={set} prefix={prefix} />
      <ellipse cx="300" cy={spot.y} rx={250 * spot.scale} ry={62 * spot.scale} fill={`url(#${prefix}-light)`} />
      <ellipse cx="300" cy={spot.y + 4 * spot.scale} rx={96 * spot.scale} ry={15 * spot.scale} opacity=".32" />
      {children}
      {people.map(({ way, i, x, y, r }) => (
        <g key={way * (i + 1)} fill={crowd}>
          <path d={`M${x - r * 1.9} ${y + r * 4.4}Q${x - r * 1.8} ${y + r * 1.1} ${x} ${y + r * 1.05}Q${x + r * 1.8} ${y + r * 1.1} ${x + r * 1.9} ${y + r * 4.4}Z`} stroke="#fff" strokeOpacity=".1" />
          <circle cx={x} cy={y} r={r} stroke="#fff" strokeOpacity=".1" />
          {flash === i * 2 + (way > 0 ? 1 : 0) && <circle cx={x - way * r * 1.4} cy={y + r * 0.6} r={r * 2.6} fill={`url(#${prefix}-light)`} />}
        </g>
      ))}
    </>
  );
}
/** Puts a figure, 400 by 900 with its feet near 850, on the catwalk. */
export const onSpot = (far: number) => { const { y, scale } = spotAt(far); return `translate(${(300 - 200 * scale).toFixed(1)} ${(y - 850 * scale).toFixed(1)}) scale(${scale.toFixed(3)})`; };
