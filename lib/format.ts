import { french } from "./french";
import type { Both, Lang, Shoot, SizeName } from "./types";

export type Values = Record<string, string | number>;

/** Translates a line and fills in {placeholders}. */
export function translate(lang: Lang, text: string, values?: Values) {
  const line = lang === "fr" && Object.hasOwn(french, text) ? french[text] : text;
  return values ? line.replace(/\{(\w+)\}/g, (all, key) => String(values[key] ?? all)) : line;
}
export const pickText = (lang: Lang, text: Both) => (lang === "fr" && text.fr) || text.en;

// Dates are written here, not by the browser, so the server and the page always agree.
const months = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
};
const weekdays = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
};

export type Month = { year: number; month: number };
export const isDay = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
};
export const isoDay = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
export const monthOf = (day: string): Month => ({ year: +day.slice(0, 4), month: +day.slice(5, 7) - 1 });
export const addMonths = ({ year, month }: Month, by: number): Month => monthOf(isoDay(year, month + by, 1));
export const monthsBetween = (a: Month, b: Month) => (b.year - a.year) * 12 + b.month - a.month;
export const monthName = ({ year, month }: Month, lang: Lang = "en") => `${months[lang][month]} ${year}`;
/** The days of a month, with how many empty cells come before the first (weeks start on Monday). */
export function monthDays({ year, month }: Month) {
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  return { lead, days: Array.from({ length: count }, (_, i) => isoDay(year, month, i + 1)) };
}
export function dayName(day: string, lang: Lang = "en", style: "long" | "short" = "long") {
  const date = new Date(day);
  const week = weekdays[lang][date.getUTCDay()];
  return `${style === "short" ? week.slice(0, 3) : week}${lang === "en" ? "," : ""} ${date.getUTCDate()} ${months[lang][date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}
export const todayInLondon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export type Unit = "cm" | "in";
const inches = (cm: number) => Math.round((cm / 2.54) * 2) / 2;
export function sizeText(value: number | string, unit: Unit, lang: Lang, name?: SizeName | string) {
  if (typeof value !== "number") return translate(lang, value);
  if (unit === "cm") return `${value} cm`;
  const [foot, inch] = lang === "fr" ? ["pi", "po"] : ["ft", "in"];
  if (name !== "Height") return `${inches(value)} ${inch}`;
  const total = Math.round(value / 2.54);
  return `${Math.floor(total / 12)} ${foot} ${total % 12} ${inch}`;
}

export const MAX_BUDGET = 3000;
export function budgetText(value: number, lang: Lang = "en") {
  if (!value) return "";
  const text = `£${String(value).replace(/\B(?=(\d{3})+$)/g, ",")}`;
  return value >= MAX_BUDGET ? translate(lang, "{n} or more", { n: text }) : text;
}

const slugify = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "shoot";
/** One address per shoot. Shoots with the same title get a number. */
export function shootSlugs(shoots: Shoot[]) {
  const used = new Map<string, number>();
  return shoots.map((shoot) => {
    const base = slugify(shoot.title.en);
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
}
