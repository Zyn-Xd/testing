import type { Fabric } from "./body/fabric.ts";

/* The wardrobe. Warm and dressy (0 to 3) are what the client judges. */

export type Slot = "dress" | "top" | "bottom" | "coat" | "shoes" | "bag" | "hat" | "extra";
export type Tag = "sport" | "denim" | "knit" | "tailored" | "long" | "flat" | "sun" | "shine" | "vintage";
/** `fabric` is what it's made of. `folds` and `shade` name pictures of its folds and seams in `public/play/wear`. `heel` is how high it holds the heel, as an angle. `flows` hangs loose round the legs. `held` is carried in the hand and made in code. */
export type Item = {
  slot: Slot; id: string; name: string; warm: number; dressy: number; dry?: boolean; tags?: readonly Tag[];
  fabric: Fabric; first: Colour; folds?: string; shade?: string; heel?: number; tuck?: boolean; slim?: boolean; tall?: boolean; held?: boolean; flows?: boolean;
};

export const slots: readonly Slot[] = ["dress", "top", "bottom", "coat", "shoes", "bag", "hat", "extra"];
export const slotNames: Record<Slot, string> = { dress: "Dresses", top: "Tops", bottom: "Bottoms", coat: "Coats and jackets", shoes: "Shoes", bag: "Bags", hat: "Hats", extra: "Extras" };

export const items: readonly Item[] = [
  { slot: "dress", id: "slip", name: "Satin slip dress", warm: 0, dressy: 3, tags: ["shine", "long"], fabric: "satin", first: "teal", flows: true },
  { slot: "dress", id: "sundress", name: "Sundress", warm: 0, dressy: 1, tags: ["sun"], fabric: "cotton", first: "yellow", flows: true },
  { slot: "dress", id: "gown", name: "Evening gown", warm: 1, dressy: 3, tags: ["long", "shine"], fabric: "satin", first: "red", flows: true },
  { slot: "dress", id: "tiered", name: "Tiered dress", warm: 0, dressy: 2, tags: ["sun", "long"], fabric: "cotton", first: "white", flows: true },
  { slot: "dress", id: "flapper", name: "Twenties dress", warm: 1, dressy: 2, tags: ["vintage"], fabric: "satin", first: "green", flows: true },
  { slot: "dress", id: "sixties", name: "Shift dress", warm: 1, dressy: 2, tags: ["vintage"], fabric: "wool", first: "orange", flows: true },
  { slot: "dress", id: "keyhole", name: "Gathered dress", warm: 1, dressy: 2, fabric: "cotton", first: "blue", flows: true },
  { slot: "dress", id: "ruffle", name: "Ruffle dress", warm: 0, dressy: 2, tags: ["sun"], fabric: "cotton", first: "pink", flows: true },
  { slot: "dress", id: "party", name: "Party dress", warm: 0, dressy: 3, tags: ["shine", "vintage"], fabric: "satin", first: "lilac", flows: true },

  { slot: "top", id: "tee", name: "T-shirt", warm: 0, dressy: 0, tags: ["sport"], fabric: "cotton", first: "white", folds: "casual" },
  { slot: "top", id: "tucked", name: "Tucked-in tee", warm: 0, dressy: 1, tags: ["vintage"], fabric: "cotton", first: "stone", tuck: true },
  { slot: "top", id: "polo", name: "Polo shirt", warm: 0, dressy: 1, tags: ["sport"], fabric: "cotton", first: "navy", folds: "polo" },
  { slot: "top", id: "shirt", name: "Fitted shirt", warm: 1, dressy: 2, tags: ["tailored"], fabric: "cotton", first: "white", folds: "elegant" },
  { slot: "top", id: "big-shirt", name: "Easy shirt", warm: 1, dressy: 1, fabric: "cotton", first: "sky", folds: "big-shirt" },
  { slot: "top", id: "roll-neck", name: "Roll-neck", warm: 2, dressy: 1, tags: ["knit"], fabric: "rib", first: "black", tuck: true },
  { slot: "top", id: "jumper", name: "Fisherman jumper", warm: 3, dressy: 0, tags: ["knit"], fabric: "knit", first: "stone", folds: "jumper" },
  { slot: "top", id: "cami", name: "Satin camisole", warm: 0, dressy: 3, tags: ["shine"], fabric: "satin", first: "stone" },
  { slot: "top", id: "halter", name: "High-neck top", warm: 0, dressy: 2, tags: ["sun"], fabric: "rib", first: "orange" },
  { slot: "top", id: "keyhole-top", name: "Vest top", warm: 0, dressy: 0, tags: ["sun", "sport"], fabric: "cotton", first: "mint" },

  { slot: "bottom", id: "jeans", name: "Slim jeans", warm: 1, dressy: 0, tags: ["denim"], fabric: "denim", first: "blue", folds: "casual", shade: "jeans", slim: true },
  { slot: "bottom", id: "wide-jeans", name: "Wide jeans", warm: 1, dressy: 0, tags: ["denim", "vintage"], fabric: "denim", first: "navy", folds: "casual", shade: "jeans" },
  { slot: "bottom", id: "suit-trousers", name: "Suit trousers", warm: 1, dressy: 3, tags: ["tailored"], fabric: "wool", first: "navy", folds: "suit" },
  { slot: "bottom", id: "wool-trousers", name: "Wool trousers", warm: 2, dressy: 2, tags: ["tailored"], fabric: "wool", first: "grey", slim: true },
  { slot: "bottom", id: "joggers", name: "Loose joggers", warm: 2, dressy: 0, tags: ["sport"], fabric: "cotton", first: "grey" },
  { slot: "bottom", id: "leggings", name: "Leggings", warm: 1, dressy: 0, tags: ["sport"], fabric: "nylon", first: "black", slim: true },
  { slot: "bottom", id: "pencil", name: "Pencil skirt", warm: 1, dressy: 2, tags: ["tailored"], fabric: "wool", first: "black", folds: "elegant", flows: true },
  { slot: "bottom", id: "lace-skirt", name: "Swing skirt", warm: 0, dressy: 1, tags: ["vintage", "sun"], fabric: "cotton", first: "red", flows: true },
  { slot: "bottom", id: "full-skirt", name: "Long full skirt", warm: 1, dressy: 2, tags: ["long", "vintage"], fabric: "cotton", first: "green", flows: true },
  { slot: "bottom", id: "tiered-skirt", name: "Tiered satin skirt", warm: 1, dressy: 3, tags: ["shine", "long"], fabric: "satin", first: "pink", flows: true },

  { slot: "coat", id: "blazer", name: "Blazer", warm: 1, dressy: 3, tags: ["tailored"], fabric: "wool", first: "navy", folds: "suit", shade: "suit", flows: true },
  { slot: "coat", id: "double", name: "Double-breasted jacket", warm: 1, dressy: 3, tags: ["tailored", "vintage"], fabric: "wool", first: "grey", folds: "double", flows: true },
  { slot: "coat", id: "dinner", name: "Dinner jacket", warm: 1, dressy: 3, tags: ["tailored", "shine"], fabric: "satin", first: "white", folds: "dinner", flows: true },
  { slot: "coat", id: "denim-jacket", name: "Denim jacket", warm: 1, dressy: 0, tags: ["denim"], fabric: "denim", first: "blue", folds: "field", shade: "field" },
  { slot: "coat", id: "biker", name: "Leather jacket", warm: 2, dressy: 1, dry: true, tags: ["vintage"], fabric: "leather", first: "black", folds: "field", shade: "field" },
  { slot: "coat", id: "puffer", name: "Puffer jacket", warm: 3, dressy: 0, dry: true, tags: ["sport"], fabric: "nylon", first: "red" },
  { slot: "coat", id: "raincoat", name: "Raincoat", warm: 1, dressy: 0, dry: true, fabric: "rubber", first: "yellow", flows: true },
  { slot: "coat", id: "long-coat", name: "Long wool coat", warm: 3, dressy: 2, tags: ["long", "tailored"], fabric: "wool", first: "stone", flows: true },
  { slot: "coat", id: "robe", name: "Wrap coat", warm: 2, dressy: 2, tags: ["long", "vintage"], fabric: "wool", first: "pink", folds: "robe", flows: true },

  { slot: "shoes", id: "trainers", name: "Trainers", warm: 0, dressy: 0, tags: ["sport", "flat"], fabric: "leather", first: "white", shade: "trainers" },
  { slot: "shoes", id: "heels", name: "Heeled booties", warm: 0, dressy: 3, fabric: "leather", first: "black", heel: 0.42 },
  { slot: "shoes", id: "loafers", name: "Loafers", warm: 0, dressy: 2, tags: ["tailored", "flat"], fabric: "leather", first: "brown", folds: "loafers", shade: "loafers" },
  { slot: "shoes", id: "flats", name: "Ballet flats", warm: 0, dressy: 2, tags: ["flat"], fabric: "leather", first: "red" },
  { slot: "shoes", id: "bow-flats", name: "Flats with a bow", warm: 0, dressy: 2, tags: ["flat", "vintage"], fabric: "satin", first: "pink" },
  { slot: "shoes", id: "ankle-boots", name: "Ankle boots", warm: 1, dressy: 1, dry: true, fabric: "leather", first: "brown" },
  { slot: "shoes", id: "knee-boots", name: "Tall boots", warm: 1, dressy: 2, dry: true, tags: ["vintage"], fabric: "leather", first: "black", tall: true },
  { slot: "shoes", id: "wellies", name: "Wellies", warm: 1, dressy: 0, dry: true, tags: ["flat"], fabric: "rubber", first: "green", tall: true },
  { slot: "shoes", id: "walking-boots", name: "Walking boots", warm: 1, dressy: 0, dry: true, tags: ["sport", "flat"], fabric: "leather", first: "black", shade: "walking-boots" },

  { slot: "bag", id: "tote", name: "Tote", warm: 0, dressy: 0, fabric: "leather", first: "orange", held: true },
  { slot: "bag", id: "clutch", name: "Clutch", warm: 0, dressy: 3, fabric: "satin", first: "black", held: true },
  { slot: "bag", id: "bucket-bag", name: "Bucket bag", warm: 0, dressy: 1, fabric: "leather", first: "red", held: true },
  { slot: "bag", id: "suitcase", name: "Small suitcase", warm: 0, dressy: 1, tags: ["vintage"], fabric: "leather", first: "brown", held: true },
  { slot: "bag", id: "cross-body", name: "Cross-body bag", warm: 0, dressy: 1, fabric: "leather", first: "stone" },
  { slot: "bag", id: "backpack", name: "Backpack", warm: 0, dressy: 0, tags: ["sport"], fabric: "nylon", first: "navy" },

  { slot: "hat", id: "beret", name: "Beret", warm: 1, dressy: 2, tags: ["vintage"], fabric: "wool", first: "red" },
  { slot: "hat", id: "fedora", name: "Fedora", warm: 0, dressy: 2, tags: ["vintage"], fabric: "wool", first: "grey" },
  { slot: "hat", id: "cloche", name: "Cloche", warm: 1, dressy: 2, tags: ["vintage"], fabric: "wool", first: "green" },
  { slot: "hat", id: "wide-hat", name: "Wide straw hat", warm: 0, dressy: 2, tags: ["sun"], fabric: "straw", first: "stone" },
  { slot: "hat", id: "bucket-hat", name: "Bucket hat", warm: 0, dressy: 0, dry: true, tags: ["sun"], fabric: "nylon", first: "yellow" },
  { slot: "hat", id: "beanie", name: "Beanie", warm: 1, dressy: 0, tags: ["knit"], fabric: "rib", first: "orange" },

  { slot: "extra", id: "sunglasses", name: "Sunglasses", warm: 0, dressy: 1, tags: ["sun"], fabric: "pearl", first: "black" },
  { slot: "extra", id: "glasses", name: "Glasses", warm: 0, dressy: 1, tags: ["vintage"], fabric: "pearl", first: "black" },
  { slot: "extra", id: "wool-scarf", name: "Wool scarf", warm: 1, dressy: 0, tags: ["knit"], fabric: "knit", first: "red" },
  { slot: "extra", id: "pearls", name: "Pearls", warm: 0, dressy: 3, tags: ["shine", "vintage"], fabric: "pearl", first: "white" },
  { slot: "extra", id: "long-gloves", name: "Long gloves", warm: 1, dressy: 3, tags: ["vintage"], fabric: "satin", first: "black" },
  { slot: "extra", id: "hoops", name: "Hoop earrings", warm: 0, dressy: 1, tags: ["shine"], fabric: "metal", first: "yellow" },
  { slot: "extra", id: "waist-belt", name: "Waist belt", warm: 0, dressy: 1, fabric: "leather", first: "brown" },
];
export const itemOf = (id: string) => items.find((item) => item.id === id);

export type Family = "neutral" | "warm" | "cool" | "soft";
/** `on` is what stripes, dots and flowers are in. */
export const colours = {
  white: { name: "White", hex: "#f4f3f0", on: "#23262b", family: "neutral" },
  stone: { name: "Stone", hex: "#c9bda9", on: "#4a4034", family: "neutral" },
  grey: { name: "Grey", hex: "#8b9097", on: "#e9ebee", family: "neutral" },
  black: { name: "Black", hex: "#22242a", on: "#d9dbe0", family: "neutral" },
  brown: { name: "Brown", hex: "#6f4630", on: "#ecd9c6", family: "neutral" },
  red: { name: "Red", hex: "#cf2e33", on: "#fbe6e3", family: "warm" },
  orange: { name: "Orange", hex: "#e67a2e", on: "#fff0de", family: "warm" },
  yellow: { name: "Yellow", hex: "#efbe35", on: "#4d3c0a", family: "warm" },
  green: { name: "Green", hex: "#2f7a55", on: "#dcf1e3", family: "cool" },
  teal: { name: "Teal", hex: "#1f7f8c", on: "#dbf3f4", family: "cool" },
  blue: { name: "Blue", hex: "#2f5fb3", on: "#e4edfb", family: "cool" },
  navy: { name: "Navy", hex: "#263556", on: "#d8e0f0", family: "cool" },
  pink: { name: "Pink", hex: "#eba0b5", on: "#7c2341", family: "soft" },
  lilac: { name: "Lilac", hex: "#b9a6dc", on: "#40306b", family: "soft" },
  sky: { name: "Sky", hex: "#a5cbe6", on: "#1f4664", family: "soft" },
  mint: { name: "Mint", hex: "#a9d8c0", on: "#1d5740", family: "soft" },
} as const satisfies Record<string, { name: string; hex: string; on: string; family: Family }>;
export type Colour = keyof typeof colours;
export const colourIds = Object.keys(colours) as Colour[];

export const patterns = { plain: "Plain", stripes: "Stripes", checks: "Checks", dots: "Dots", flowers: "Flowers", zigzag: "Zigzag" } as const;
export type Pattern = keyof typeof patterns;
export const patternIds = Object.keys(patterns) as Pattern[];
