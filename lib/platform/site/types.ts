import type { Both } from "@/lib/types";

/** Where a button goes: "" for nowhere, "page:<id>", "site:apply" and the like for pages the site makes itself, "https://…" or "mailto:…". */
export type LinkTo = string;
export type SiteButton = { label: Both; to: LinkTo };
export type Tone = "plain" | "tinted" | "strong";
/** Images are ids from site_images, or "" for none. */
export type Section = { id: string; heading: Both; /** Kept in the draft, but not shown. Left out when it shows. */ hidden?: true } & (
  | { type: "opening"; text: Both; layout: "words" | "beside" | "wide"; image: string; button: SiteButton }
  | { type: "text"; body: Both; image: string; side: "left" | "right"; tone: Tone }
  | { type: "photos"; layout: "even" | "natural" | "row"; photos: { image: string; caption: Both }[] }
  | { type: "models"; intro: Both; show: "all" | "some" | "board"; models: string[]; board?: string; /** The most to show. 0, or left out, is everyone. */ limit?: number; /** Lets visitors filter by name, height, hair and eyes. */ filters?: true; button?: SiteButton }
  | { type: "facts"; tone: Tone; facts: { label: Both; value: Both }[] }
  | { type: "questions"; questions: { q: Both; a: Both }[] }
  /** What clients or models said. Staff type these in, so they must be real and allowed. */
  | { type: "quotes"; tone: Tone; quotes: { words: Both; who: string; role: Both }[] }
  | { type: "contact"; intro: Both; askCompany: boolean; askDay: boolean; thanks: Both }
  | { type: "action"; text: Both; tone: Tone; button: SiteButton }
  | { type: "services"; intro: Both; layout: "list" | "cards"; services: { name: Both; text: Both; image: string }[] }
  | { type: "team"; intro: Both; people: { name: string; role: Both; text: Both; image: string }[] }
  /** Companies the agency really works with. `image` is a logo. */
  | { type: "clients"; tone: Tone; intro: Both; clients: { name: string; image: string }[] }
  | { type: "steps"; tone: Tone; intro: Both; steps: { name: Both; text: Both }[] }
  | { type: "statement"; tone: Tone; words: Both; align: "left" | "centre" }
  /** A photo to the edge of the screen with words beside it. */
  | { type: "split"; tone: Tone; body: Both; image: string; side: "left" | "right"; button: SiteButton }
  | { type: "hours"; tone: Tone; address: Both; days: { name: Both; hours: Both }[]; note: Both }
  | { type: "news"; intro: Both; count: number }
  | { type: "calls"; intro: Both; count: number }
);
export type SectionType = Section["type"];
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;

export type PageKind = "home" | "about" | "roster" | "contact" | "custom";
export type SitePage = {
  id: string;
  kind: PageKind;
  /** The last part of the address. Empty for the home page. */
  slug: string;
  inMenu: boolean;
  /** The name in the menu. */
  name: Both;
  /** The title and description for search engines. The name is used when the title is empty. */
  title: Both;
  description: Both;
  sections: Section[];
  /** The photo that goes with a shared link. Left out when nobody chose one. */
  share?: string;
  /** Asks search engines to leave this page out. */
  noindex?: true;
};
/** What the site_pages.data column holds. */
export type PageData = Omit<SitePage, "id" | "kind" | "slug">;

export type Theme = { colours: string; accent: string; type: "display" | "plain" | "wide" | "classic" | "art" | "modern" | "poster" | "journal" | "studio"; size: "calm" | "large"; corners: "square" | "round" } & Partial<{
  /** The agency’s own page and word colours, instead of a set’s. The same for every visitor. */
  own: { page: string; ink: string };
  mode: "auto" | "light" | "dark";
  buttons: "square" | "soft" | "round";
  spacing: "close" | "normal" | "airy";
  header: "line" | "centre" | "quiet";
  footer: "line" | "large" | "centre";
}>;
export type SiteSettings = { name: string; french: boolean; theme: Theme; email: string; phone: string; place: Both; instagram: string; /** A photo’s id. Sites saved before logos existed don’t have it. */ logo?: string };
/** A whole site, as published. */
export type SiteDoc = { settings: SiteSettings; pages: SitePage[] };

export type SiteImage = { id: string; alt_en: string; alt_fr: string; width: number; height: number; small_width: number };
export type SiteMessage = {
  id: string;
  name: string;
  email: string;
  company: string;
  day: string | null;
  message: string;
  /** The model they asked about, if they wrote from that model’s page. */
  model_id: string | null;
  model: string | null;
  lang: "en" | "fr";
  status: "open" | "done";
  created_at: number;
  /** 1 once it has been turned into an enquiry, even if that booking was later deleted. */
  turned: number;
};

/** What visitors see of a model: their name, a photo too, or measurements as well. */
export type ModelShows = "name" | "photo" | "sizes";
