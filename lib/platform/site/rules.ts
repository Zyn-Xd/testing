import type { Both, Lang } from "@/lib/types";
import type { LinkTo, Section, SectionType, SiteButton, SiteDoc, SiteImage, SitePage } from "./types";

export const most = { pages: 20, sections: 24, photos: 24, models: 200, facts: 12, questions: 20, quotes: 8, services: 20, people: 40, clients: 60, steps: 12, days: 14, images: 200, versions: 30 };

export const sectionNames: Record<SectionType, string> = {
  opening: "Opening", text: "Text", photos: "Photos", models: "Models", facts: "Facts", questions: "Questions", quotes: "What people say", contact: "Contact form", action: "Call to action",
  statement: "Big statement", split: "Photo and words, side by side", services: "What you do", steps: "Steps", team: "Your team", clients: "Clients", hours: "Address and opening hours", news: "Latest news", calls: "Open castings",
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

/** Pages the site makes itself, which a button can lead to. */
export const ownPages = { "site:apply": "The form to join", "site:castings": "Open castings", "site:news": "News" };
export function isLink(value: string): value is LinkTo {
  if (!value || /^page:[\w-]{1,40}$/.test(value) || Object.hasOwn(ownPages, value)) return true;
  if (/^mailto:[^\s@<>&"',;?]+@[^\s@<>&"',;?]+\.[^\s@<>&"',;?]+$/.test(value)) return true;
  return /^https:\/\/[^\s"'<>\\]+$/.test(value) && URL.canParse(value) && !new URL(value).username;
}
/** The address a button opens, or null when it has nowhere to go. */
export function linkHref(to: LinkTo, handle: string, pages: SitePage[], lang: Lang) {
  if (to.startsWith("site:")) return pagePath(handle, to.slice(5), lang);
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

/** Moves one item to another place, for dragging. */
export function place<T>(list: T[], from: number, to: number): T[] {
  if (from === to || !(from in list) || !(to in list)) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** The rows of a section that each have a photo. */
const pictured = (section: Section): { image: string }[] => {
  switch (section.type) {
    case "photos": return section.photos;
    case "services": return section.services;
    case "team": return section.people;
    case "clients": return section.clients;
    case "opening": case "text": case "split": return [section];
    default: return [];
  }
};
export const sectionImages = (section: Section): string[] => pictured(section).map((row) => row.image).filter(Boolean);
/** Every photo of a page. The one for shared links comes first, so it is the one used for them. */
export const pageImages = (page: Pick<SitePage, "sections" | "share">) => [...(page.share ? [page.share] : []), ...page.sections.flatMap(sectionImages)];
export const isShown = (section: Section) => !section.hidden;
/** A site as visitors get it, without the sections staff have hidden. */
export const shownDoc = (doc: SiteDoc): SiteDoc => ({ ...doc, pages: doc.pages.map((page) => ({ ...page, sections: page.sections.filter(isShown) })) });

/** Takes out photos that no longer exist, so an old version can be edited again. */
export function withoutLost(section: Section, exists: (image: string) => boolean): Section {
  const kept = <T extends { image: string }>(row: T): T => (row.image && !exists(row.image) ? { ...row, image: "" } : row);
  switch (section.type) {
    case "photos": return { ...section, photos: section.photos.filter((p) => exists(p.image)) };
    case "services": return { ...section, services: section.services.map(kept) };
    case "team": return { ...section, people: section.people.map(kept) };
    case "clients": return { ...section, clients: section.clients.map(kept) };
    case "text": case "split": return kept(section);
    case "opening": return section.image && !exists(section.image) ? { ...section, image: "", layout: "words" } : section;
    default: return section;
  }
}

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

const PLACEHOLDER = /\[(?:Replace|À remplacer) ?: ?[^\]]*\]/g;
/** Words from a ready-made layout that nobody has replaced yet, anywhere inside a value. French is looked at only when the site has it. */
export function placeholders(value: unknown, french: boolean): string[] {
  if (typeof value === "string") return value.match(PLACEHOLDER) ?? [];
  if (!value || typeof value !== "object") return [];
  return [...new Set(Object.entries(value).flatMap(([key, one]) => (key === "fr" && !french ? [] : placeholders(one, french))))];
}

/** What is true outside the website’s own draft. Something left out isn’t checked. */
type Now = { applying?: boolean; boards?: string[] };
/** Everything that would look unfinished to a visitor. A site can only be published when this is empty. */
export function problems({ settings, pages }: SiteDoc, shownModels: number, { applying, boards }: Now = {}) {
  const found: { page: string; text: string }[] = [];
  const full = (text: Both) => Boolean(text.en);
  const button = ({ label, to }: SiteButton, needed: boolean) => {
    if (!full(label) && !to) return needed && "needs a button with words and somewhere to go";
    if (!full(label)) return "has a button without words";
    if (!to) return "has a button that goes nowhere";
    if (to === "site:apply" && applying === false) return "has a button to the form to join, which is closed. Open it in Applications";
    return to.startsWith("page:") && !pages.some((p) => p.id === to.slice(5)) && "has a button to a page that was deleted";
  };
  const check = (s: Section): (string | false | undefined)[] => {
    switch (s.type) {
      case "opening": return [!full(s.heading) && "needs a heading", s.layout !== "words" && !s.image && "needs a photo, or the layout with words only", button(s.button, false)];
      case "text": return [!full(s.body) && "has no text"];
      case "photos": return [!s.photos.length && "has no photos"];
      case "models": return [
        s.show === "board" ? (!s.board ? "needs a board" : boards && !boards.includes(s.board) && `shows the board “${s.board}”, which nobody is on`) : (s.show === "all" ? !shownModels : !s.models.length) && "has no models chosen",
        s.button && button(s.button, false),
      ];
      case "facts": return [(!s.facts.length || !s.facts.every((f) => full(f.label) && full(f.value))) && "needs a name and a value for every fact"];
      case "questions": return [(!s.questions.length || !s.questions.every((q) => full(q.q) && full(q.a))) && "needs a question and an answer in every row"];
      case "quotes": return [(!s.quotes.length || !s.quotes.every((q) => full(q.words) && q.who)) && "needs words and a name for every quote"];
      case "contact": return [];
      case "action": return [!full(s.heading) && "needs a heading", button(s.button, true)];
      case "services": return [(!s.services.length || !s.services.every((one) => full(one.name))) && "needs a name for everything you do"];
      case "team": return [(!s.people.length || !s.people.every((one) => one.name)) && "needs a name for every person"];
      case "clients": return [(!s.clients.length || !s.clients.every((one) => one.name)) && "needs a name for every client"];
      case "steps": return [(!s.steps.length || !s.steps.every((one) => full(one.name))) && "needs a name for every step"];
      case "statement": return [!full(s.words) && "has no words"];
      case "split": return [!full(s.body) && !full(s.heading) && "has no words", !s.image && "needs a photo", button(s.button, false)];
      case "hours": return [!full(s.address) && !s.days.length && "needs an address or opening hours", !s.days.every((one) => full(one.name) && full(one.hours)) && "needs a day and its hours in every row"];
      // These fill themselves, and say so when there is nothing to show.
      case "news": case "calls": return [];
    }
  };
  for (const page of pages) {
    const add = (text: string) => found.push({ page: page.id, text: `${page.name.en}: ${text}` });
    const shown = page.sections.filter(isShown);
    if (!page.sections.length) add("the page is empty. Add a section, or delete the page.");
    else if (!shown.length) add("every section is hidden. Show one, or delete the page.");
    else if (mainHeading(shown) < 0) add("at least one section needs a heading.");
    page.sections.forEach((s, i) => {
      if (s.hidden) return;
      const left = placeholders(s, settings.french);
      for (const text of [...check(s), left.length > 0 && `still has words to replace: ${left.join(" ")}`]) if (text) add(`section ${i + 1} (${sectionNames[s.type]}) ${text}.`);
    });
    const left = placeholders([page.title, page.description], settings.french);
    if (left.length) add(`the words for search engines still have words to replace: ${left.join(" ")}.`);
  }
  return found;
}

/** How long a title and a description can be before search engines usually cut them short. */
export const shows = { title: 60, description: 155 };
/** Things worth doing that don’t stop anyone publishing. */
export function advice({ settings, pages }: SiteDoc, images: Pick<SiteImage, "id" | "alt_en" | "alt_fr">[]) {
  const found: { page: string; text: string }[] = [];
  const known = new Map(images.map((image) => [image.id, image]));
  for (const page of pages) {
    const add = (text: string) => found.push({ page: page.id, text: `${page.name.en}: ${text}` });
    const shown = page.sections.filter(isShown);
    if (!page.noindex && !page.description.en && !shown.some((s) => s.type === "opening" && s.text.en)) add("has no description for search engines.");
    if (page.title.en.length > shows.title) add(`the search title is ${page.title.en.length} letters long. Search engines usually cut it after about ${shows.title}.`);
    const used = [...new Set(pageImages({ share: page.share, sections: shown }))].flatMap((id) => known.get(id) ?? []);
    const [plain, french] = [used.filter((i) => !described(i.alt_en)).length, settings.french ? used.filter((i) => !described(i.alt_fr)).length : 0];
    if (plain) add(`${plain === 1 ? "one photo needs" : `${plain} photos need`} a proper description.`);
    if (french) add(`${french === 1 ? "one photo has" : `${french} photos have`} no French description.`);
  }
  return found;
}
/** Whether a photo’s description says something. A file’s name or a lone word like “photo” doesn’t. */
export const described = (alt: string) => Boolean(alt.trim()) && !/^\S*\.(jpe?g|png|webp|gif|heic)$/i.test(alt.trim()) && !/^(img|dsc|image|photo|picture|untitled)[\s_-]*\d*$/i.test(alt.trim());

/** Search engines, link previews and other programs. They say so themselves, so this isn't perfect. */
export const isProgram = (agent: string | null) => !agent || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|curl|wget|python|headless|lighthouse|monitor/i.test(agent);

/** From this many models, a list on the website gets a box to find one by name. */
export const FINDABLE = 12;
const bare = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Whether every part of what was typed is in the name, whatever the order, capitals or accents. */
export const nameHas = (name: string, typed: string) => bare(typed).split(/\s+/).every((part) => bare(name).includes(part));
