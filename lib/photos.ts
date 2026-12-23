import type { JobType } from "./types";

export type Slot = { key: string; title: string; label: string; note?: string; at?: string; place?: "studio" | "out" };

/** Every place on the site that shows a photo. `label` is the name used on the private page. */
export const portfolio: Slot[] = [
  { key: "close-up", title: "Close-up portrait", label: "Portfolio: close-up", note: "Face clear, strong light", at: "50% 25%" },
  { key: "full-length", title: "Full length", label: "Portfolio: full length", note: "Head to toe" },
  { key: "movement", title: "Movement", label: "Portfolio: movement", note: "Walking, turning or jumping" },
  { key: "fashion", title: "Fashion", label: "Portfolio: fashion", note: "Styled look, clothes in focus", at: "50% 25%" },
  { key: "commercial", title: "Commercial", label: "Portfolio: commercial", note: "Relaxed and friendly", at: "50% 30%" },
];
export const digitals: Slot[] = [
  { key: "dig-face", title: "Face", label: "Digitals: face" },
  { key: "dig-half", title: "Half length", label: "Digitals: half length" },
  { key: "dig-front", title: "Front", label: "Digitals: front" },
  { key: "dig-side", title: "Side", label: "Digitals: side" },
];
export const lookbook: Slot[] = [
  { key: "look-1", title: "Red studio", label: "Lookbook 1", place: "studio" },
  { key: "look-2", title: "Cord jacket", label: "Lookbook 2", place: "studio" },
  { key: "look-3", title: "Evening lights", label: "Lookbook 3", place: "out" },
  { key: "look-4", title: "Walking", label: "Lookbook 4", place: "studio" },
  { key: "look-5", title: "Winter coat", label: "Lookbook 5", place: "out" },
  { key: "look-6", title: "Street", label: "Lookbook 6", place: "out" },
  { key: "look-7", title: "Seated", label: "Lookbook 7", place: "studio" },
];
const singles: Slot[] = [
  { key: "hero", title: "Red top", label: "Opening photo" },
  { key: "about", title: "Blue light", label: "About me" },
  { key: "runway", title: "On the runway", label: "Work I’d like to do" },
];

export const slots: Slot[] = [...portfolio, ...digitals, ...lookbook, ...singles];
export const slotKeys = slots.map((s) => s.key);
export const slotByKey = (key: string) => slots.find((s) => s.key === key);

/** The opening photo is shown larger, so it is saved larger. */
export const photoWidths = (key: string) => (key === "hero" ? { small: 800, big: 1500 } : { small: 480, big: 1000 });

export function photoUrl(key: string, versions: Record<string, number>, size: "big" | "small" = "big") {
  const file = size === "small" ? `${key}-s.webp` : `${key}.webp`;
  const version = versions[key];
  return version == null ? `/img/${file}` : `/photo/${file}?v=${version}`;
}

export const jobTypes: { type: JobType; icon: "news" | "megaphone" | "walk" | "bag" | "question"; text?: string }[] = [
  { type: "Editorial", icon: "news", text: "Fashion and beauty stories for magazines and online titles." },
  { type: "Commercial", icon: "megaphone", text: "Advertising, lifestyle and brand campaigns." },
  { type: "Runway", icon: "walk", text: "Shows, presentations and showroom fittings." },
  { type: "E-commerce", icon: "bag", text: "Lookbooks and product pages for online shops." },
  { type: "Something else", icon: "question" },
];
