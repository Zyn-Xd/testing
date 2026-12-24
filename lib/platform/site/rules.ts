import type { Both, Lang } from "@/lib/types";
import type { LinkTo, Section, SectionType, SiteButton, SiteDoc, SitePage } from "./types";

export const most = { pages: 20, sections: 24, photos: 24, models: 200, facts: 12, questions: 20, quotes: 8, images: 200, versions: 30 };

export const sectionNames: Record<SectionType, string> = {
  opening: "Opening", text: "Text", photos: "Photos", models: "Models", facts: "Facts", questions: "Questions", quotes: "What people say", contact: "Contact form", action: "Call to action",
};

/** Page addresses the site needs for itself. */
const reserved = new Set(["en", "fr", "image", "model-photo", "sitemap", "api", "apply", "castings", "news"]);
export const isSlug = (value: string) => value.length <= 60 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && !reserved.has(value);

export const pagePath = (handle: string, slug: string, lang: Lang = "en") => `/m/${handle}${lang === "fr" ? "/fr" : ""}${slug && `/${slug}`}`;
/** What goes after /m/<handle>/ for a model's own page. */
export const modelSlug = (id: string) => `model/${id}`;
/** Splits what follows /m/<handle>/ into a language and a page, a model's own page or some news. Null when it can't be either. */
export function readPath(path: string[] = []): { lang: Lang; slug: string; model?: string; post?: string } | null {
  const [lang, rest]: [Lang, string[]] = path[0] === "fr" ? ["fr", path.slice(1)] : ["en", path];
  if (rest.length === 2 && rest[0] === "model" && /^[0-9a-f-]{36}$/.test(rest[1])) return { lang, slug: modelSlug(rest[1]), model: rest[1] };
  if (rest.length === 2 && rest[0] === "news" && /^[a-z0-9-]{1,80}$/.test(rest[1])) return { lang, slug: `news/${rest[1]}`, post: rest[1] };
  return rest.length > 1 ? null : { lang, slug: rest[0] ?? "" };
}

export function isLink(value: string): value is LinkTo {
  if (!value || /^page:[\w-]{1,40}$/.test(value)) return true;
  if (/^mailto:[^\s@<>&"',;?]+@[^\s@<>&"',;?]+\.[^\s@<>&"',;?]+$/.test(value)) return true;
  return /^https:\/\/[^\s"'<>\\]+$/.test(value) && URL.canParse(value) && !new URL(value).username;
}
/** The address a button opens, or null when it has nowhere to go. */
export function linkHref(to: LinkTo, handle: string, pages: SitePage[], lang: Lang) {
  if (!to.startsWith("page:")) return to || null;
  const page = pages.find((p) => p.id === to.slice(5));
  return page ? pagePath(handle, page.slug, lang) : null;
}

/** Moves one item a place up or down. Gives back the same list when it is already at the end. */
export function move<T>(list: T[], index: number, by: 1 | -1): T[] {
  const to = index + by;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

export const sectionImages = (section: Section): string[] =>
  (section.type === "photos" ? section.photos.map((p) => p.image) : section.type === "opening" || section.type === "text" ? [section.image] : []).filter(Boolean);
export const pageImages = (page: Pick<SitePage, "sections">) => page.sections.flatMap(sectionImages);

/** Takes out photos that no longer exist, so an old version can be edited again. */
export const withoutLost = (section: Section, exists: (image: string) => boolean): Section =>
  section.type === "photos"
    ? { ...section, photos: section.photos.filter((p) => exists(p.image)) }
    : (section.type === "opening" || section.type === "text") && section.image && !exists(section.image)
      ? { ...section, image: "", ...(section.type === "opening" && { layout: "words" as const }) }
      : section;

/** How many model cards go in each row on a wide screen. Rows of three and four take turns, and none is left half empty. */
export function cardRows(count: number): number[] {
  if (count <= 4) return count ? [count] : [];
  if (count === 5) return [2, 3];
  const rows: number[] = [];
  for (let left = count; left > 0; ) {
    const first = rows.length % 2 ? 4 : 3;
    const row = [0, 3, 4].includes(left - first) || left - first > 5 ? first : 7 - first;
    rows.push(row);
    left -= row;
  }
  return rows;
}

/** Puts photos in rows of one or two: a wide photo always gets a row to itself. */
export function photoRows<T extends { width: number; height: number }>(photos: T[]): T[][] {
  const rows: T[][] = [];
  const wide = (p: T) => p.width > p.height;
  for (const photo of photos) {
    const last = rows.at(-1);
    if (last?.length === 1 && !wide(last[0]) && !wide(photo)) last.push(photo);
    else rows.push([photo]);
  }
  return rows;
}

/** The section whose heading is the page's main heading. */
export const mainHeading = (sections: Section[]) => sections.findIndex((s) => s.heading.en);

/** Everything that would look unfinished to a visitor. A site can only be published when this is empty. */
export function problems({ pages }: SiteDoc, shownModels: number) {
  const found: { page: string; text: string }[] = [];
  const full = (text: Both) => Boolean(text.en);
  const button = ({ label, to }: SiteButton, needed: boolean) => {
    if (!full(label) && !to) return needed && "needs a button with words and somewhere to go";
    if (!full(label)) return "has a button without words";
    if (!to) return "has a button that goes nowhere";
    return to.startsWith("page:") && !pages.some((p) => p.id === to.slice(5)) && "has a button to a page that was deleted";
  };
  const check = (s: Section): (string | false)[] => {
    switch (s.type) {
      case "opening": return [!full(s.heading) && "needs a heading", s.layout !== "words" && !s.image && "needs a photo, or the layout with words only", button(s.button, false)];
      case "text": return [!full(s.body) && "has no text"];
      case "photos": return [!s.photos.length && "has no photos"];
      case "models": return [(s.show === "all" ? !shownModels : !s.models.length) && "has no models chosen"];
      case "facts": return [(!s.facts.length || !s.facts.every((f) => full(f.label) && full(f.value))) && "needs a name and a value for every fact"];
      case "questions": return [(!s.questions.length || !s.questions.every((q) => full(q.q) && full(q.a))) && "needs a question and an answer in every row"];
      case "quotes": return [(!s.quotes.length || !s.quotes.every((q) => full(q.words) && q.who)) && "needs words and a name for every quote"];
      case "contact": return [];
      case "action": return [!full(s.heading) && "needs a heading", button(s.button, true)];
    }
  };
  for (const page of pages) {
    const add = (text: string) => found.push({ page: page.id, text: `${page.name.en}: ${text}` });
    if (!page.sections.length) add("the page is empty. Add a section, or delete the page.");
    else if (mainHeading(page.sections) < 0) add("at least one section needs a heading.");
    page.sections.forEach((s, i) => { for (const text of check(s)) if (text) add(`section ${i + 1} (${sectionNames[s.type]}) ${text}.`); });
  }
  return found;
}

/** Search engines, link previews and other programs. They say so themselves, so this isn't perfect. */
export const isProgram = (agent: string | null) => !agent || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|curl|wget|python|headless|lighthouse|monitor/i.test(agent);

/** From this many models, a list on the website gets a box to find one by name. */
export const FINDABLE = 12;
const bare = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Whether every part of what was typed is in the name, whatever the order, capitals or accents. */
export const nameHas = (name: string, typed: string) => bare(typed).split(/\s+/).every((part) => bare(name).includes(part));
