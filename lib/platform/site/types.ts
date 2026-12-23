import type { Both } from "@/lib/types";

/** Where a button goes: "" for nowhere, "page:<id>", "https://…" or "mailto:…". */
export type LinkTo = string;
export type SiteButton = { label: Both; to: LinkTo };
export type Tone = "plain" | "tinted" | "strong";
/** Images are ids from site_images, or "" for none. */
export type Section = { id: string; heading: Both } & (
  | { type: "opening"; text: Both; layout: "words" | "beside" | "wide"; image: string; button: SiteButton }
  | { type: "text"; body: Both; image: string; side: "left" | "right"; tone: Tone }
  | { type: "photos"; layout: "even" | "natural"; photos: { image: string; caption: Both }[] }
  | { type: "models"; intro: Both; show: "all" | "some"; models: string[] }
  | { type: "facts"; tone: Tone; facts: { label: Both; value: Both }[] }
  | { type: "questions"; questions: { q: Both; a: Both }[] }
  /** What clients or models said. Staff type these in, so they must be real and allowed. */
  | { type: "quotes"; tone: Tone; quotes: { words: Both; who: string; role: Both }[] }
  | { type: "contact"; intro: Both; askCompany: boolean; askDay: boolean; thanks: Both }
  | { type: "action"; text: Both; tone: Tone; button: SiteButton }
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
};
/** What the site_pages.data column holds. */
export type PageData = Omit<SitePage, "id" | "kind" | "slug">;

export type Theme = { colours: string; accent: string; type: "display" | "plain" | "wide" | "classic" | "art"; size: "calm" | "large"; corners: "square" | "round" };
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
