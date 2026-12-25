import { colours, type Item, itemOf } from "./clothes.ts";
import type { Look, Worn } from "./look.ts";
import type { Show, Wish } from "./shows.ts";

/* The client's marks. Every one comes with its reason, so losing points says what to try next. */

export type Mark = { name: string; points: number; why: string };
export const EACH = 10;
export const MOST_DRESS = 5 * EACH;
export const MOST_WALK = 50;

type Piece = Worn & { item: Item };
export const piecesOf = ({ wears }: Look): Piece[] => Object.values(wears).flatMap((worn) => { const item = itemOf(worn.id); return item ? [{ ...worn, item }] : []; });
const keep = (points: number) => Math.max(0, Math.min(EACH, Math.round(points)));

export const warmthOf = (look: Look) => piecesOf(look).reduce((sum, { item }) => sum + item.warm, 0);
/** Averaged over the clothes and shoes. Bags, hats and extras don't count, so a tote never spoils a gown. */
export function dressyOf(look: Look) {
  const pieces = piecesOf(look);
  const main = pieces.filter(({ item }) => ["dress", "top", "bottom", "coat", "shoes"].includes(item.slot));
  if (!main.length) return 0;
  const average = (list: Piece[]) => list.reduce((sum, { item }) => sum + item.dressy, 0) / list.length;
  return average(main);
}

function answers(wish: Wish, { item, pattern }: Piece) {
  if ("tags" in wish) return wish.tags.some((tag) => item.tags?.includes(tag));
  if ("dry" in wish) return item.dry === true;
  if ("slots" in wish) return (wish.slots as readonly string[]).includes(item.slot);
  return pattern !== "plain";
}
export const wishCount = (wish: Wish, look: Look) => piecesOf(look).filter((piece) => answers(wish, piece)).length;

function weather(look: Look, [least, most]: Show["warm"]): Mark {
  const now = warmthOf(look);
  const off = now < least ? least - now : now > most ? now - most : 0;
  return { name: "Weather", points: keep(EACH - off * 3), why: off === 0 ? "Right for the weather." : now < least ? (off > 2 ? "They’d freeze in that." : "A bit cold. Add a layer.") : off > 2 ? "Far too hot." : "A bit warm. Take a layer off." };
}
function occasion(look: Look, [least, most]: Show["dressy"]): Mark {
  const now = dressyOf(look);
  const off = now < least ? least - now : now > most ? now - most : 0;
  return { name: "Occasion", points: keep(EACH - Math.ceil(off * 2) * 2.5), why: off === 0 ? "Dressed for the occasion." : now < least ? "Too casual for this one." : "Too dressed up for this one." };
}
function colour(look: Look, { words, families }: Show["colours"]): Mark {
  const pieces = piecesOf(look);
  const share = pieces.filter((piece) => (families as readonly string[]).includes(colours[piece.colour].family)).length / Math.max(1, pieces.length);
  return { name: "Colours", points: keep((share / 0.6) * EACH), why: share >= 0.6 ? `${words}, as they asked.` : share > 0 ? `More of what they asked for: ${words.toLowerCase()}.` : `They asked for ${words.toLowerCase()}, and there are none.` };
}
/** Few enough colours and patterns, and at least one finishing touch. */
function together(look: Look): Mark {
  const pieces = piecesOf(look);
  const bright = new Set(pieces.filter((piece) => colours[piece.colour].family !== "neutral").map((piece) => piece.colour)).size;
  const patterned = new Set(pieces.filter((piece) => piece.pattern !== "plain").map((piece) => piece.pattern)).size;
  const touches = pieces.filter(({ item }) => ["bag", "hat", "extra"].includes(item.slot)).length;
  const problems: [number, string][] = [[Math.max(0, bright - 3) * 3, `${bright} colours at once is a lot.`], [Math.max(0, patterned - 1) * 3, "The patterns fight each other. Keep to one kind."], [touches ? 0 : 3, "It needs a finishing touch: a bag, a hat or an extra."]];
  const worst = [...problems].sort((a, b) => b[0] - a[0])[0];
  return { name: "Goes together", points: keep(EACH - problems.reduce((sum, [lost]) => sum + lost, 0)), why: worst[0] ? worst[1] : "It all goes together." };
}
function wished(look: Look, wish: Wish): Mark {
  const found = wishCount(wish, look);
  return { name: "Their wish", points: keep((Math.min(found, wish.pieces) / wish.pieces) * EACH), why: found >= wish.pieces ? `${wish.words}: yes.` : `${wish.words}: ${found} of ${wish.pieces}.` };
}
export const judge = (look: Look, show: Show): Mark[] => [weather(look, show.warm), occasion(look, show.dressy), colour(look, show.colours), together(look), wished(look, show.wish)];
export const sum = (marks: Mark[]) => marks.reduce((all, { points }) => all + points, 0);

/** The walk is left out when it was only watched, and the clothes then count for everything. */
export const totalOf = (dress: number, walk: number | null) => (walk === null ? dress * 2 : dress + walk);
export function verdict(total: number) {
  if (total >= 90) return "They want you for the cover.";
  if (total >= 75) return "Front row, on their feet.";
  if (total >= 55) return "They’ll book you again.";
  if (total >= 35) return "Not quite what they asked for.";
  return "The client has gone very quiet.";
}
/** Out of five, for the list of shows. */
export const starsOf = (total: number) => Math.max(1, Math.min(5, Math.ceil(total / 20)));
