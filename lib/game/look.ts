import { type Colour, colourIds, itemOf, items, type Pattern, patternIds, type Slot, slots } from "./clothes.ts";

/* What the model wears, and how a look is written down for a link or the lookbook. */

export type Sex = "f" | "m";
/** Who can walk. None of them is a real person: their faces were made for the game. `like` is how each one starts. */
export const models = [
  { id: "amara", name: "Amara", sex: "f", like: { skin: 5, hair: "afro", hairColour: 0, eyes: "brown" } },
  { id: "ines", name: "Ines", sex: "f", like: { skin: 3, hair: "long", hairColour: 1, eyes: "brown" } },
  { id: "mei", name: "Mei", sex: "f", like: { skin: 1, hair: "fringe", hairColour: 0, eyes: "brown" } },
  { id: "freya", name: "Freya", sex: "f", like: { skin: 0, hair: "ponytail", hairColour: 4, eyes: "blue" } },
  { id: "priya", name: "Priya", sex: "f", like: { skin: 2, hair: "braid", hairColour: 0, eyes: "green" } },
  { id: "kofi", name: "Kofi", sex: "m", like: { skin: 5, hair: "shaved", hairColour: 0, eyes: "brown" } },
  { id: "mateo", name: "Mateo", sex: "m", like: { skin: 1, hair: "short", hairColour: 1, eyes: "green" } },
  { id: "jun", name: "Jun", sex: "m", like: { skin: 1, hair: "side", hairColour: 0, eyes: "brown" } },
] as const satisfies readonly { id: string; name: string; sex: Sex; like: { skin: number; hair: Hair; hairColour: number; eyes: string } }[];
export type ModelId = (typeof models)[number]["id"];
export const modelOf = (id: ModelId) => models.find((model) => model.id === id)!;
export const skins = ["#efcfb6", "#e2b592", "#c08a60", "#99623f", "#744429", "#4f2d1d"] as const;
export const skinNames = ["Very light", "Light", "Medium", "Tan", "Brown", "Deep brown"] as const;
export const hairColours = ["#1b1512", "#432a1c", "#7b4a2b", "#b98248", "#dcc08a", "#93321a", "#a9abb0", "#cf5a82"] as const;
export const hairColourNames = ["Black", "Dark brown", "Brown", "Honey", "Blonde", "Red", "Silver", "Pink"] as const;
export const hairs = ["shaved", "crop", "short", "side", "pixie", "bob", "sleek", "inverted", "fringe", "long", "ponytail", "braid", "afro"] as const;
export type Hair = (typeof hairs)[number];
export const hairNames: Record<Hair, string> = { shaved: "Shaved", crop: "Crop", short: "Short", side: "Side parting", pixie: "Pixie", bob: "Layered bob", sleek: "Round bob", inverted: "Angled bob", fringe: "Bob with a fringe", long: "Long", ponytail: "Ponytail", braid: "Plait", afro: "Afro" };
export const builds = ["Narrow", "Medium", "Broad", "Full"] as const;

export type Person = { model: ModelId; skin: number; hair: Hair; hairColour: number; build: number };
export type Worn = { id: string; colour: Colour; pattern: Pattern };
export type Look = { person: Person; wears: Partial<Record<Slot, Worn>> };

/** A model as they come. */
export function startOf(model: ModelId, build: number): Person { const { skin, hair, hairColour } = modelOf(model).like; return { model, skin, hair, hairColour, build }; }
export const firstLook: Look = { person: startOf("ines", 1), wears: {} };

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

/** The look as it's drawn. Nobody stands on a stage undressed, so a plain T-shirt and joggers fill in for what they haven't been given yet. They aren't marked. */
export function withBasics(look: Look): Look {
  const { dress, top, bottom } = look.wears;
  if (dress || (top && bottom)) return look;
  return { ...look, wears: { ...look.wears, top: top ?? { id: "tee", colour: "white", pattern: "plain" }, bottom: bottom ?? { id: "joggers", colour: "grey", pattern: "plain" } } };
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
  const who = [models.findIndex(({ id }) => id === person.model), person.skin, hairs.indexOf(person.hair), person.hairColour, person.build].join(".");
  return [who, ...slots.flatMap((slot) => { const worn = wears[slot]; return worn ? [`${worn.id}.${worn.colour}.${worn.pattern}`] : []; })].join("~");
}
/** Reads one back. Links and saved looks can hold anything, so whatever isn't in the wardrobe is left out. Null when it isn't a look at all. */
export function readLook(text: unknown): Look | null {
  if (typeof text !== "string" || text.length > 600) return null;
  const [who, ...rest] = text.split("~");
  const numbers = who.split(".").map(Number);
  const most = [models.length, skins.length, hairs.length, hairColours.length, builds.length];
  if (numbers.length !== 5 || numbers.some((n, i) => !Number.isInteger(n) || n < 0 || n >= most[i])) return null;
  let look: Look = { person: { model: models[numbers[0]].id, skin: numbers[1], hair: hairs[numbers[2]], hairColour: numbers[3], build: numbers[4] }, wears: {} };
  for (const part of rest.slice(0, slots.length)) {
    const [id, colour, pattern] = part.split(".");
    if (itemOf(id) && colourIds.includes(colour as Colour) && patternIds.includes(pattern as Pattern)) look = wear(look, { id, colour: colour as Colour, pattern: pattern as Pattern });
  }
  return look;
}
