/* The wardrobe. `cut` is what the drawing needs; warm and dressy (0 to 3) are what the client judges. */

export type Neck = "crew" | "v" | "square" | "high" | "collar" | "strap" | "off";
export type TopCut = { neck: Neck; sleeve: number; loose: number; hem: number; tuck?: boolean; puff?: boolean; flare?: number; detail?: "buttons" | "ribs" | "bow" | "pocket" | "logo" | "wrap" };
export type LegCut = { kind: "legs"; length: number; thigh: number; knee: number; end: number; detail?: "crease" | "pockets" | "cuff" };
export type SkirtCut = { kind: "skirt"; hem: number; flare: number; detail?: "pleats" | "tiers" | "slit" | "buttons" };
export type CoatCut = { hem: number; loose: number; flare: number; gap: number; sleeve: number; collar: "lapel" | "stand" | "hood" | "fur" | "none"; detail?: "quilt" | "zip" | "buttons" | "belt" | "studs" };
export type ShoeCut = { shaft: number; sole: number; toe: "round" | "point"; heel?: boolean; open?: boolean; detail?: "laces" | "bar" | "band" };
export type BagCut = "tote" | "clutch" | "cross" | "bucket" | "case" | "back";
export type HatCut = "beret" | "bucket" | "brim" | "beanie" | "cap" | "scarf";
export type ExtraCut = "sunglasses" | "glasses" | "scarf" | "pearls" | "tie" | "gloves" | "hoops" | "belt";

type Base = { id: string; name: string; warm: number; dressy: number; dry?: boolean; tags?: readonly Tag[] };
export type Tag = "sport" | "denim" | "knit" | "tailored" | "long" | "flat" | "sun" | "shine" | "vintage";
type Pieces = { dress: { top: TopCut; skirt: SkirtCut }; top: TopCut; bottom: LegCut | SkirtCut; coat: CoatCut; shoes: ShoeCut; bag: BagCut; hat: HatCut; extra: ExtraCut };
export type Slot = keyof Pieces;
export type Item<S extends Slot = Slot> = S extends Slot ? Base & { slot: S; cut: Pieces[S] } : never;

export const slots: readonly Slot[] = ["dress", "top", "bottom", "coat", "shoes", "bag", "hat", "extra"];
export const slotNames: Record<Slot, string> = { dress: "Dresses", top: "Tops", bottom: "Bottoms", coat: "Coats and jackets", shoes: "Shoes", bag: "Bags", hat: "Hats", extra: "Extras" };

const WAIST = 336;
export const items: readonly Item[] = [
  { slot: "dress", id: "slip", name: "Slip dress", warm: 0, dressy: 3, tags: ["shine", "long"], cut: { top: { neck: "strap", sleeve: 0, loose: 2, hem: WAIST }, skirt: { kind: "skirt", hem: 700, flare: 14, detail: "slit" } } },
  { slot: "dress", id: "sundress", name: "Sundress", warm: 0, dressy: 1, tags: ["sun"], cut: { top: { neck: "square", sleeve: 0, loose: 1, hem: WAIST }, skirt: { kind: "skirt", hem: 590, flare: 62, detail: "tiers" } } },
  { slot: "dress", id: "shirt-dress", name: "Shirt dress", warm: 1, dressy: 1, cut: { top: { neck: "collar", sleeve: 0.45, loose: 6, hem: WAIST, detail: "buttons" }, skirt: { kind: "skirt", hem: 640, flare: 26, detail: "buttons" } } },
  { slot: "dress", id: "wrap", name: "Wrap dress", warm: 1, dressy: 2, cut: { top: { neck: "v", sleeve: 0.72, loose: 3, hem: WAIST, detail: "wrap" }, skirt: { kind: "skirt", hem: 660, flare: 36 } } },
  { slot: "dress", id: "gown", name: "Ball gown", warm: 1, dressy: 3, tags: ["long", "shine"], cut: { top: { neck: "off", sleeve: 0, loose: 0, hem: WAIST }, skirt: { kind: "skirt", hem: 836, flare: 104, detail: "tiers" } } },
  { slot: "dress", id: "column", name: "High-neck column", warm: 2, dressy: 3, tags: ["long"], cut: { top: { neck: "high", sleeve: 1, loose: 2, hem: WAIST }, skirt: { kind: "skirt", hem: 800, flare: 6, detail: "slit" } } },
  { slot: "dress", id: "sixties", name: "Sixties shift", warm: 1, dressy: 2, tags: ["vintage"], cut: { top: { neck: "crew", sleeve: 0.3, loose: 8, hem: WAIST }, skirt: { kind: "skirt", hem: 540, flare: 24 } } },
  { slot: "dress", id: "jumper-dress", name: "Jumper dress", warm: 3, dressy: 1, tags: ["knit"], cut: { top: { neck: "high", sleeve: 1, loose: 10, hem: WAIST, detail: "ribs" }, skirt: { kind: "skirt", hem: 580, flare: 8 } } },

  { slot: "top", id: "tee", name: "T-shirt", warm: 0, dressy: 0, tags: ["sport"], cut: { neck: "crew", sleeve: 0.36, loose: 7, hem: 402 } },
  { slot: "top", id: "vest", name: "Vest top", warm: 0, dressy: 0, tags: ["sport"], cut: { neck: "square", sleeve: 0, loose: 1, hem: 396 } },
  { slot: "top", id: "shirt", name: "Crisp shirt", warm: 1, dressy: 2, tags: ["tailored"], cut: { neck: "collar", sleeve: 1, loose: 5, hem: 400, tuck: true, detail: "buttons" } },
  { slot: "top", id: "blouse", name: "Bow blouse", warm: 1, dressy: 2, tags: ["vintage"], cut: { neck: "crew", sleeve: 0.95, loose: 6, hem: 400, tuck: true, puff: true, detail: "bow" } },
  { slot: "top", id: "roll-neck", name: "Roll-neck", warm: 2, dressy: 1, tags: ["knit"], cut: { neck: "high", sleeve: 1, loose: 1, hem: 400, tuck: true } },
  { slot: "top", id: "jumper", name: "Chunky jumper", warm: 3, dressy: 0, tags: ["knit"], cut: { neck: "crew", sleeve: 1, loose: 14, hem: 418, detail: "ribs" } },
  { slot: "top", id: "cami", name: "Satin camisole", warm: 0, dressy: 3, tags: ["shine"], cut: { neck: "strap", sleeve: 0, loose: 2, hem: 400, tuck: true } },
  { slot: "top", id: "sweatshirt", name: "Sweatshirt", warm: 2, dressy: 0, tags: ["sport"], cut: { neck: "crew", sleeve: 1, loose: 12, hem: 412, detail: "logo" } },
  { slot: "top", id: "crop", name: "Short knit", warm: 1, dressy: 1, tags: ["knit"], cut: { neck: "v", sleeve: 0.7, loose: 3, hem: 332, detail: "ribs" } },
  { slot: "top", id: "bardot", name: "Off-shoulder top", warm: 0, dressy: 2, tags: ["sun"], cut: { neck: "off", sleeve: 0.5, loose: 2, hem: 396, tuck: true, puff: true } },

  { slot: "bottom", id: "jeans", name: "Straight jeans", warm: 1, dressy: 0, tags: ["denim"], cut: { kind: "legs", length: 0.97, thigh: 31, knee: 22, end: 20, detail: "pockets" } },
  { slot: "bottom", id: "wide-jeans", name: "Wide jeans", warm: 1, dressy: 0, tags: ["denim", "vintage"], cut: { kind: "legs", length: 1.05, thigh: 32, knee: 31, end: 39, detail: "pockets" } },
  { slot: "bottom", id: "suit-trousers", name: "Suit trousers", warm: 1, dressy: 3, tags: ["tailored"], cut: { kind: "legs", length: 1.02, thigh: 32, knee: 27, end: 26, detail: "crease" } },
  { slot: "bottom", id: "joggers", name: "Joggers", warm: 2, dressy: 0, tags: ["sport"], cut: { kind: "legs", length: 0.95, thigh: 33, knee: 25, end: 15, detail: "cuff" } },
  { slot: "bottom", id: "cords", name: "Cord trousers", warm: 2, dressy: 1, tags: ["vintage"], cut: { kind: "legs", length: 1.03, thigh: 31, knee: 25, end: 32 } },
  { slot: "bottom", id: "shorts", name: "Long shorts", warm: 0, dressy: 1, tags: ["sun"], cut: { kind: "legs", length: 0.42, thigh: 34, knee: 32, end: 31, detail: "crease" } },
  { slot: "bottom", id: "cropped", name: "Cropped trousers", warm: 1, dressy: 2, tags: ["tailored"], cut: { kind: "legs", length: 0.8, thigh: 31, knee: 23, end: 19 } },
  { slot: "bottom", id: "pleated", name: "Pleated skirt", warm: 1, dressy: 2, cut: { kind: "skirt", hem: 660, flare: 46, detail: "pleats" } },
  { slot: "bottom", id: "pencil", name: "Pencil skirt", warm: 1, dressy: 2, tags: ["tailored"], cut: { kind: "skirt", hem: 610, flare: -6 } },
  { slot: "bottom", id: "a-line", name: "A-line skirt", warm: 0, dressy: 1, tags: ["vintage"], cut: { kind: "skirt", hem: 550, flare: 34, detail: "buttons" } },
  { slot: "bottom", id: "satin-skirt", name: "Long satin skirt", warm: 1, dressy: 3, tags: ["shine", "long"], cut: { kind: "skirt", hem: 778, flare: 22 } },

  { slot: "coat", id: "blazer", name: "Blazer", warm: 1, dressy: 3, tags: ["tailored"], cut: { hem: 440, loose: 11, flare: 4, gap: 14, sleeve: 1, collar: "lapel", detail: "buttons" } },
  { slot: "coat", id: "trench", name: "Trench coat", warm: 2, dressy: 2, dry: true, tags: ["long"], cut: { hem: 660, loose: 14, flare: 26, gap: 18, sleeve: 1, collar: "lapel", detail: "belt" } },
  { slot: "coat", id: "raincoat", name: "Raincoat", warm: 1, dressy: 0, dry: true, cut: { hem: 560, loose: 18, flare: 22, gap: 8, sleeve: 1, collar: "hood", detail: "buttons" } },
  { slot: "coat", id: "puffer", name: "Puffer jacket", warm: 3, dressy: 0, dry: true, tags: ["sport"], cut: { hem: 424, loose: 26, flare: 0, gap: 6, sleeve: 1, collar: "stand", detail: "quilt" } },
  { slot: "coat", id: "wool-coat", name: "Long wool coat", warm: 3, dressy: 2, tags: ["long", "tailored"], cut: { hem: 720, loose: 15, flare: 16, gap: 24, sleeve: 1, collar: "lapel" } },
  { slot: "coat", id: "denim-jacket", name: "Denim jacket", warm: 1, dressy: 0, tags: ["denim"], cut: { hem: 372, loose: 11, flare: -2, gap: 20, sleeve: 1, collar: "lapel", detail: "buttons" } },
  { slot: "coat", id: "biker", name: "Biker jacket", warm: 2, dressy: 1, dry: true, cut: { hem: 364, loose: 10, flare: -2, gap: 16, sleeve: 1, collar: "lapel", detail: "zip" } },
  { slot: "coat", id: "faux-fur", name: "Fake fur coat", warm: 3, dressy: 3, tags: ["vintage"], cut: { hem: 540, loose: 28, flare: 10, gap: 22, sleeve: 1, collar: "fur" } },
  { slot: "coat", id: "cardigan", name: "Long cardigan", warm: 2, dressy: 0, tags: ["knit"], cut: { hem: 520, loose: 11, flare: 6, gap: 30, sleeve: 1, collar: "none", detail: "buttons" } },

  { slot: "shoes", id: "trainers", name: "Trainers", warm: 0, dressy: 0, tags: ["sport", "flat"], cut: { shaft: 0, sole: 8, toe: "round", detail: "laces" } },
  { slot: "shoes", id: "heels", name: "High heels", warm: 0, dressy: 3, cut: { shaft: 0, sole: 0, toe: "point", heel: true } },
  { slot: "shoes", id: "loafers", name: "Loafers", warm: 0, dressy: 2, tags: ["tailored", "flat"], cut: { shaft: 0, sole: 3, toe: "round", detail: "bar" } },
  { slot: "shoes", id: "ankle-boots", name: "Ankle boots", warm: 1, dressy: 1, dry: true, cut: { shaft: 46, sole: 4, toe: "point", heel: true } },
  { slot: "shoes", id: "knee-boots", name: "Knee boots", warm: 1, dressy: 2, dry: true, tags: ["vintage"], cut: { shaft: 166, sole: 3, toe: "point", heel: true } },
  { slot: "shoes", id: "wellies", name: "Wellies", warm: 1, dressy: 0, dry: true, tags: ["flat"], cut: { shaft: 140, sole: 8, toe: "round", detail: "band" } },
  { slot: "shoes", id: "walking-boots", name: "Walking boots", warm: 1, dressy: 0, dry: true, tags: ["sport", "flat"], cut: { shaft: 50, sole: 10, toe: "round", detail: "laces" } },
  { slot: "shoes", id: "sandals", name: "Sandals", warm: 0, dressy: 1, tags: ["sun", "flat"], cut: { shaft: 0, sole: 4, toe: "round", open: true } },
  { slot: "shoes", id: "platforms", name: "Platforms", warm: 0, dressy: 2, tags: ["vintage"], cut: { shaft: 0, sole: 18, toe: "round", heel: true, detail: "bar" } },

  { slot: "bag", id: "tote", name: "Tote", warm: 0, dressy: 0, cut: "tote" },
  { slot: "bag", id: "clutch", name: "Clutch", warm: 0, dressy: 3, cut: "clutch" },
  { slot: "bag", id: "cross-body", name: "Cross-body bag", warm: 0, dressy: 1, cut: "cross" },
  { slot: "bag", id: "bucket-bag", name: "Bucket bag", warm: 0, dressy: 1, cut: "bucket" },
  { slot: "bag", id: "suitcase", name: "Small suitcase", warm: 0, dressy: 1, tags: ["vintage"], cut: "case" },
  { slot: "bag", id: "backpack", name: "Backpack", warm: 0, dressy: 0, tags: ["sport"], cut: "back" },

  { slot: "hat", id: "beret", name: "Beret", warm: 1, dressy: 2, tags: ["vintage"], cut: "beret" },
  { slot: "hat", id: "bucket-hat", name: "Bucket hat", warm: 0, dressy: 0, dry: true, tags: ["sun"], cut: "bucket" },
  { slot: "hat", id: "wide-hat", name: "Wide straw hat", warm: 0, dressy: 2, tags: ["sun"], cut: "brim" },
  { slot: "hat", id: "beanie", name: "Beanie", warm: 1, dressy: 0, tags: ["knit"], cut: "beanie" },
  { slot: "hat", id: "cap", name: "Cap", warm: 0, dressy: 0, tags: ["sport", "sun"], cut: "cap" },
  { slot: "hat", id: "headscarf", name: "Headscarf", warm: 0, dressy: 1, tags: ["vintage", "sun"], cut: "scarf" },

  { slot: "extra", id: "sunglasses", name: "Sunglasses", warm: 0, dressy: 1, tags: ["sun"], cut: "sunglasses" },
  { slot: "extra", id: "glasses", name: "Round glasses", warm: 0, dressy: 1, tags: ["vintage"], cut: "glasses" },
  { slot: "extra", id: "wool-scarf", name: "Wool scarf", warm: 1, dressy: 0, tags: ["knit"], cut: "scarf" },
  { slot: "extra", id: "pearls", name: "Pearls", warm: 0, dressy: 3, tags: ["shine", "vintage"], cut: "pearls" },
  { slot: "extra", id: "tie", name: "Tie", warm: 0, dressy: 3, tags: ["tailored"], cut: "tie" },
  { slot: "extra", id: "long-gloves", name: "Long gloves", warm: 1, dressy: 3, tags: ["vintage"], cut: "gloves" },
  { slot: "extra", id: "hoops", name: "Hoop earrings", warm: 0, dressy: 1, tags: ["shine"], cut: "hoops" },
  { slot: "extra", id: "waist-belt", name: "Waist belt", warm: 0, dressy: 1, cut: "belt" },
];
export const itemOf = (id: string) => items.find((item) => item.id === id);

export type Family = "neutral" | "warm" | "cool" | "soft";
/** `on` is what stripes, dots and stitching are drawn in. */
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
