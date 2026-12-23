import type { Measurements, Photo, Sizes } from "./types";

/** What each size is called, and the range we accept so slips like 17 for 170 are caught. */
export const sizes: { key: keyof Sizes; name: string; min: number; max: number }[] = [
  { key: "height", name: "Height", min: 50, max: 230 },
  { key: "chest", name: "Chest or bust", min: 40, max: 180 },
  { key: "waist", name: "Waist", min: 35, max: 180 },
  { key: "hips", name: "Hips", min: 40, max: 190 },
  { key: "inseam", name: "Inseam", min: 20, max: 120 },
  { key: "shoe", name: "Shoe (EU)", min: 15, max: 55 },
];
export const books = ["portfolio", "digitals"] as const;
export const bookNames = { portfolio: "Portfolio", digitals: "Digitals" } as const;
export const MOST_PHOTOS = 30;
/** How many go on a comp card after the cover. */
export const CARD_PHOTOS = 4;
/** The photos on the comp card after the cover: the picked ones, or the first ones when nobody has picked. */
export function cardPhotos(photos: Photo[], coverId: string | null | undefined) {
  const able = photos.filter((photo) => photo.book === "portfolio" && photo.id !== coverId);
  const picked = able.filter((photo) => photo.onCard);
  return (picked.length ? picked : able).slice(0, CARD_PHOTOS);
}

export const todayIn = (timezone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/** Anyone born after this day is under 18. Someone born on 29 February turns 18 on 1 March. */
export const adultIfBornBy = (today: string) => `${Number(today.slice(0, 4)) - 18}${today.slice(4)}`;

/** How a size moved since the time before, such as "+2". Empty when it didn't, or when either is missing. */
export function changeText(now: number | null, before: number | null | undefined) {
  if (now === null || before === null || before === undefined || now === before) return "";
  return now > before ? `+${now - before}` : `−${before - now}`;
}
/** Swaps one item with its neighbour. Returns the same list when it is already at that end. */
export function move<T>(list: T[], from: number, by: 1 | -1): T[] {
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
/** "a, b, , A" becomes ["a", "b"]. */
export function splitList(text: string) {
  const found = new Map<string, string>();
  for (const part of text.split(",").map((p) => p.trim())) if (part && !found.has(part.toLowerCase())) found.set(part.toLowerCase(), part);
  return [...found.values()];
}
export const isEmpty = (m: Measurements) => !m.hair && !m.eyes && sizes.every(({ key }) => m[key] === null);
