import { type Colour, colourIds, itemOf, items, type Pattern, patternIds, type Slot, slots } from "./clothes.ts";

/* What the model wears, and how a look is written down for a link or the lookbook. */

export const skins = ["#f6d9c6", "#e8bd9b", "#cf9a72", "#a9714a", "#7d4e33", "#53331f"] as const;
export const skinNames = ["Very light", "Light", "Medium", "Tan", "Brown", "Deep brown"] as const;
export const hairColours = ["#1b1716", "#4a2f22", "#8a5530", "#c98f4a", "#e6cf9c", "#a5391f", "#b9bcc2", "#d8608c"] as const;
export const hairColourNames = ["Black", "Dark brown", "Brown", "Honey", "Blonde", "Red", "Silver", "Pink"] as const;
export const hairs = ["crop", "bob", "long", "waves", "afro", "bun", "ponytail", "braids", "curls", "shaved"] as const;
export type Hair = (typeof hairs)[number];
export const hairNames: Record<Hair, string> = { crop: "Short crop", bob: "Bob", long: "Long and straight", waves: "Long waves", afro: "Afro", bun: "Bun", ponytail: "Ponytail", braids: "Braids", curls: "Curls", shaved: "Shaved" };
export const builds = [0.92, 1, 1.14, 1.28] as const;
export const buildNames = ["Narrow", "Medium", "Broad", "Full"] as const;

export type Person = { skin: number; hair: Hair; hairColour: number; build: number };
export type Worn = { id: string; colour: Colour; pattern: Pattern };
export type Look = { person: Person; wears: Partial<Record<Slot, Worn>> };

export const firstLook: Look = { person: { skin: 3, hair: "bob", hairColour: 0, build: 1 }, wears: {} };

/** A dress takes the place of a top and bottom, and the other way round. */
export function wear(look: Look, worn: Worn): Look {
  const item = itemOf(worn.id);
  if (!item) return look;
  const wears = { ...look.wears, [item.slot]: worn };
  if (item.slot === "dress") { delete wears.top; delete wears.bottom; }
  if (item.slot === "top" || item.slot === "bottom") delete wears.dress;
  return { ...look, wears };
}
export function takeOff(look: Look, slot: Slot): Look {
  const wears = { ...look.wears };
  delete wears[slot];
  return { ...look, wears };
}

/** What's still needed before walking, in words. Empty when they're ready. */
export function missing({ wears }: Look) {
  const need = [!wears.dress && !wears.top && !wears.bottom && "a dress, or a top and bottom", !wears.dress && !wears.top && wears.bottom && "a top", !wears.dress && wears.top && !wears.bottom && "a bottom", !wears.shoes && "shoes"].filter((one) => typeof one === "string");
  return need.join(", and ");
}

/** A whole outfit by chance. It keeps to two colours and one pattern, so it's a fair place to start from. */
export function surprise(look: Look, random: () => number = Math.random): Look {
  const pick = <T,>(from: readonly T[]) => from[Math.floor(random() * from.length)];
  const [main, second] = [pick(colourIds), pick(colourIds)];
  const put = (now: Look, slot: Slot, pattern: Pattern = "plain") => wear(now, { id: pick(items.filter((item) => item.slot === slot)).id, colour: random() < 0.6 ? main : second, pattern });
  let made: Look = { ...look, wears: {} };
  if (random() < 0.4) made = put(made, "dress", pick(patternIds));
  else made = put(put(made, "bottom"), "top", pick(patternIds));
  made = put(made, "shoes");
  for (const [slot, chance] of [["coat", 0.6], ["bag", 0.5], ["hat", 0.35], ["extra", 0.5]] as const) if (random() < chance) made = put(made, slot);
  return made;
}

/** Short enough for a link: the person first, then one part for each thing they wear. */
export function writeLook({ person, wears }: Look) {
  const who = [person.skin, hairs.indexOf(person.hair), person.hairColour, person.build].join(".");
  return [who, ...slots.flatMap((slot) => { const worn = wears[slot]; return worn ? [`${worn.id}.${worn.colour}.${worn.pattern}`] : []; })].join("~");
}
/** Reads one back. Links and saved looks can hold anything, so whatever isn't in the wardrobe is left out. Null when it isn't a look at all. */
export function readLook(text: unknown): Look | null {
  if (typeof text !== "string" || text.length > 600) return null;
  const [who, ...rest] = text.split("~");
  const numbers = who.split(".").map(Number);
  const most = [skins.length, hairs.length, hairColours.length, builds.length];
  if (numbers.length !== 4 || numbers.some((n, i) => !Number.isInteger(n) || n < 0 || n >= most[i])) return null;
  let look: Look = { person: { skin: numbers[0], hair: hairs[numbers[1]], hairColour: numbers[2], build: numbers[3] }, wears: {} };
  for (const part of rest.slice(0, slots.length)) {
    const [id, colour, pattern] = part.split(".");
    if (itemOf(id) && colourIds.includes(colour as Colour) && patternIds.includes(pattern as Pattern)) look = wear(look, { id, colour: colour as Colour, pattern: pattern as Pattern });
  }
  return look;
}
