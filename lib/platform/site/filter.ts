import type { PublicModel } from "./public";
import { FINDABLE, nameHas } from "./rules";

/** What a visitor asked to see in a list of models. Empty text and null are no choice. */
export type Wanted = { board: string; find: string; hair: string; eyes: string; from: number | null; to: number | null };
type Shown = Pick<PublicModel, "name" | "board" | "measurements">;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Different values, whatever their capitals, in order. */
function each(values: string[]) {
  const found = new Map<string, string>();
  for (const value of values) if (value.trim() && !found.has(value.trim().toLowerCase())) found.set(value.trim().toLowerCase(), value.trim());
  return [...found.values()].sort((a, b) => a.localeCompare(b));
}

/**
 * What a list can be filtered by. Everything comes from what visitors may already see of these models, so someone whose measurements
 * aren’t public, or who is under 18, is never part of it. A choice that would change nothing isn’t offered.
 */
export function choices(models: Shown[]) {
  const sizes = models.flatMap((m) => m.measurements ?? []);
  const heights = sizes.flatMap((s) => s.height ?? []);
  const [low, high] = [Math.floor(Math.min(...heights) / 5) * 5, Math.ceil(Math.max(...heights) / 5) * 5];
  const several = (list: string[]) => (list.length > 1 ? list : []);
  return {
    heights: new Set(heights).size > 1 ? Array.from({ length: (high - low) / 5 + 1 }, (_, i) => low + i * 5) : [],
    hair: several(each(sizes.map((s) => s.hair))),
    eyes: several(each(sizes.map((s) => s.eyes))),
    name: models.length >= FINDABLE,
  };
}

/** The models that match. A choice this list doesn’t offer, from an old link, is left out instead of showing nobody. */
export function matching<T extends Shown>(models: T[], wanted: Wanted): T[] {
  const { heights, hair, eyes } = choices(models);
  const colour = (key: "hair" | "eyes", offered: string[]) => (offered.some((one) => same(one, wanted[key])) ? wanted[key] : "");
  const [wantHair, wantEyes] = [colour("hair", hair), colour("eyes", eyes)];
  const [from, to] = heights.length ? [wanted.from, wanted.to] : [null, null];
  return models.filter(({ name, measurements: m }) => {
    if (wanted.find && !nameHas(name, wanted.find)) return false;
    if (wantHair && !(m && same(m.hair, wantHair))) return false;
    if (wantEyes && !(m && same(m.eyes, wantEyes))) return false;
    if (from === null && to === null) return true;
    return m?.height != null && m.height >= (from ?? 0) && m.height <= (to ?? 1000);
  });
}

type Query = Record<string, string | string[] | undefined>;
export function readWanted(query: Query): Wanted {
  const word = (key: string, max: number) => (typeof query[key] === "string" ? query[key].trim().slice(0, max) : "");
  const height = (key: string) => (/^\d{2,3}$/.test(word(key, 9)) ? Number(word(key, 9)) : null);
  return { board: word("board", 40), find: word("find", 80), hair: word("hair", 60), eyes: word("eyes", 60), from: height("from"), to: height("to") };
}
