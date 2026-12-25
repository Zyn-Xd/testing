import type { Family, Tag } from "./clothes.ts";

/* Who asks for what. The clients are made up. `wish` is something a tag or a kind of piece answers. */

export type SetName = "rain" | "snow" | "sun" | "city" | "sea" | "garden" | "night" | "gallery";
export type Wish = { words: string; pieces: number } & ({ tags: readonly Tag[] } | { dry: true } | { slots: readonly ("hat" | "bag" | "extra" | "coat")[] } | { patterned: true });
export type Show = {
  id: string; name: string; client: string; ask: string; set: SetName;
  /** The least and most the whole outfit should add up to, and how dressed up it should be on average. */
  warm: readonly [number, number]; dressy: readonly [number, number];
  colours: { words: string; families: readonly Family[] }; wish: Wish;
};

export const shows: readonly Show[] = [
  { id: "rain", name: "Wet pavement", client: "A raincoat maker", ask: "It’s pouring and nobody wants to look miserable. Keep them dry, and let one bright colour do the talking.", set: "rain", warm: [3, 7], dressy: [0, 1.4], colours: { words: "Warm colours", families: ["warm"] }, wish: { words: "Two pieces that keep the rain out", pieces: 2, dry: true } },
  { id: "beach", name: "Boardwalk", client: "A summer label", ask: "Thirty degrees and a breeze off the sea. Light, easy, and ready for the sun.", set: "sea", warm: [0, 1], dressy: [0, 1.6], colours: { words: "Soft or warm colours", families: ["soft", "warm"] }, wish: { words: "Two things made for the sun", pieces: 2, tags: ["sun"] } },
  { id: "gala", name: "The last gala", client: "An opera house", ask: "The biggest night of the year. Long, polished, and nothing you’d wear to the shops.", set: "night", warm: [1, 5], dressy: [2.5, 3], colours: { words: "Black, white and other neutrals", families: ["neutral"] }, wish: { words: "Something that shines", pieces: 1, tags: ["shine"] } },
  { id: "snow", name: "First snow", client: "A mountain town", ask: "The lifts open at eight and it’s well below zero. Wrap them up, but keep it stylish.", set: "snow", warm: [8, 14], dressy: [0, 1.6], colours: { words: "Cool colours", families: ["cool"] }, wish: { words: "Two knitted pieces", pieces: 2, tags: ["knit"] } },
  { id: "office", name: "Monday, nine o’clock", client: "A tailor", ask: "They run the meeting, and everyone knows it when they walk in.", set: "city", warm: [2, 5], dressy: [2, 3], colours: { words: "Neutrals or cool colours", families: ["neutral", "cool"] }, wish: { words: "Three tailored pieces", pieces: 3, tags: ["tailored"] } },
  { id: "garden", name: "Garden party", client: "A flower grower", ask: "Tea on the lawn at four. Pretty, but they’ll be standing on grass.", set: "garden", warm: [0, 3], dressy: [1, 2.3], colours: { words: "Soft colours", families: ["soft"] }, wish: { words: "A pattern on something", pieces: 1, patterned: true } },
  { id: "sport", name: "Off the pitch", client: "A sports club", ask: "Straight from training to dinner with friends. Comfortable first.", set: "sun", warm: [1, 5], dressy: [0, 0.7], colours: { words: "Warm or cool colours", families: ["warm", "cool"] }, wish: { words: "Three sporty pieces", pieces: 3, tags: ["sport"] } },
  { id: "seventies", name: "Second-hand seventies", client: "A vintage shop", ask: "Everything on the rail has had a life already. Make it look like it’s having a better one now.", set: "gallery", warm: [3, 8], dressy: [0.8, 2.2], colours: { words: "Warm colours or neutrals", families: ["warm", "neutral"] }, wish: { words: "Three vintage pieces", pieces: 3, tags: ["vintage"] } },
  { id: "denim", name: "All blue", client: "A jeans mill", ask: "Denim with denim. People say you can’t. Show them.", set: "city", warm: [1, 4], dressy: [0, 1], colours: { words: "Cool colours", families: ["cool"] }, wish: { words: "Two denim pieces", pieces: 2, tags: ["denim"] } },
  { id: "station", name: "Platform nine", client: "A luggage maker", ask: "A week away with one small bag. They’ve thought of everything.", set: "rain", warm: [4, 8], dressy: [1, 2.2], colours: { words: "Neutrals", families: ["neutral"] }, wish: { words: "A bag, a hat and an extra", pieces: 3, slots: ["bag", "hat", "extra"] } },
  { id: "opening", name: "Gallery opening", client: "A small museum", ask: "White walls, loud paintings. They should look like they belong in one.", set: "gallery", warm: [1, 5], dressy: [1.5, 3], colours: { words: "Warm colours", families: ["warm"] }, wish: { words: "Patterns on two pieces", pieces: 2, patterned: true } },
  { id: "dawn", name: "Home at dawn", client: "A night-bus company", ask: "The party’s over, it’s getting light and it’s cold. Still wearing the good clothes.", set: "night", warm: [4, 8], dressy: [2, 3], colours: { words: "Cool or soft colours", families: ["cool", "soft"] }, wish: { words: "A coat and an extra", pieces: 2, slots: ["coat", "extra"] } },
];
export const showOf = (id: string) => shows.find((show) => show.id === id);
/** The same show for everyone on the same day. */
export const showOfDay = (day: string) => shows[Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) % shows.length];
