import { colours, type Colour, type Pattern } from "@/lib/game/clothes";
import type { Worn } from "@/lib/game/look";

/* Cloth: a colour, a pattern in that colour's own second colour, and a soft shadow down both sides. */

export type Cloth = { fill: string; on: string; hex: string };
export const clothOf = (prefix: string, { colour, pattern }: Worn): Cloth => ({ fill: pattern === "plain" ? colours[colour].hex : `url(#${prefix}-${colour}-${pattern})`, on: colours[colour].on, hex: colours[colour].hex });

const sizes: Record<Exclude<Pattern, "plain">, [number, number]> = { stripes: [14, 14], checks: [26, 26], dots: [20, 20], flowers: [34, 34], zigzag: [20, 14] };
const drawn = (pattern: Pattern, on: string, hex: string) => {
  switch (pattern) {
    case "stripes": return <rect y="8" width="14" height="4" fill={on} />;
    case "checks": return <><rect width="13" height="26" fill={on} opacity=".32" /><rect width="26" height="13" fill={on} opacity=".32" /><path d="M19.5 0V26M0 19.5H26" stroke={on} strokeWidth="1" opacity=".5" /></>;
    case "dots": return <><circle cx="5" cy="5" r="2.7" fill={on} /><circle cx="15" cy="15" r="2.7" fill={on} /></>;
    case "zigzag": return <path d="M0 4L5 10L10 4L15 10L20 4" fill="none" stroke={on} strokeWidth="2.4" />;
    case "flowers": return [[9, 9], [26, 26]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`} fill={on}>{[0, 72, 144, 216, 288].map((turn) => <ellipse key={turn} cy="-4" rx="2.4" ry="3.6" transform={`rotate(${turn})`} />)}<circle r="1.6" opacity=".5" /></g>);
    default: return null;
  }
};
export function Cloths({ prefix, wears }: { prefix: string; wears: Worn[] }) {
  const needed = [...new Map(wears.filter(({ pattern }) => pattern !== "plain").map((worn) => [`${worn.colour}-${worn.pattern}`, worn])).entries()];
  return (
    <defs>
      <linearGradient id={`${prefix}-form`}><stop offset="0" stopOpacity=".3" /><stop offset=".22" stopOpacity=".07" /><stop offset=".45" stopColor="#fff" stopOpacity=".1" /><stop offset=".75" stopOpacity=".05" /><stop offset="1" stopOpacity=".32" /></linearGradient>
      <linearGradient id={`${prefix}-shine`}><stop offset=".12" stopColor="#fff" stopOpacity="0" /><stop offset=".3" stopColor="#fff" stopOpacity=".34" /><stop offset=".42" stopColor="#fff" stopOpacity="0" /><stop offset=".66" stopColor="#fff" stopOpacity=".2" /><stop offset=".8" stopColor="#fff" stopOpacity="0" /></linearGradient>
      {needed.map(([name, { colour, pattern }]) => {
        const [width, height] = sizes[pattern as keyof typeof sizes];
        const { hex, on } = colours[colour as Colour];
        return <pattern key={name} id={`${prefix}-${name}`} width={width} height={height} patternUnits="userSpaceOnUse"><rect width={width} height={height} fill={hex} />{drawn(pattern, on, hex)}</pattern>;
      })}
    </defs>
  );
}

/** One piece of cloth, shaded. `shine` is for satin and leather. */
export const Piece = ({ d, cloth, prefix, shine }: { d: string; cloth: Cloth; prefix: string; shine?: boolean }) => (
  <>
    <path d={d} fill={cloth.fill} />
    <path d={d} fill={`url(#${prefix}-form)`} stroke="#000" strokeOpacity=".22" strokeWidth="1.2" strokeLinejoin="round" />
    {shine && <path d={d} fill={`url(#${prefix}-shine)`} />}
  </>
);
/** Stitching, folds and creases. */
export const Seam = ({ d, cloth, soft, width = 1.4 }: { d: string; cloth?: Cloth; soft?: boolean; width?: number }) => <path d={d} fill="none" stroke={cloth?.on ?? "#000"} strokeOpacity={soft ? 0.16 : 0.5} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
