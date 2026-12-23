import { Refuse } from "@/lib/server/http";
import type { Both } from "@/lib/types";
import { email, type Input, items, object, oneOf, text } from "../input";
import { isLink, isSlug, most } from "./rules";
import { colourSets, isColour, lettering } from "./theme";
import type { PageData, Section, SectionType, SiteButton, SiteSettings, Theme, Tone } from "./types";

const types = ["opening", "text", "photos", "models", "facts", "questions", "quotes", "contact", "action"] as const satisfies readonly SectionType[];
const tones = ["plain", "tinted", "strong"] as const satisfies readonly Tone[];

/** Text in both languages. A draft may be unfinished, so nothing has to be filled in yet unless `required`. */
export function both(value: unknown, what: string, max: number, required = false): Both {
  const { en, fr } = object(value);
  return { en: text(en, what, max, required), fr: text(fr, `${what} in French`, max, false) };
}
const id = (value: unknown, what: string) => {
  if (value !== "" && (typeof value !== "string" || !/^[\w-]{1,40}$/.test(value))) throw new Refuse(400, `${what} isn’t right.`);
  return value;
};
const button = (value: unknown): SiteButton => {
  const { label, to } = object(value);
  const link = text(to, "The button’s link", 500, false);
  if (!isLink(link)) throw new Refuse(400, "A link should start with https:// or be an email address.");
  return { label: both(label, "The button", 60), to: link };
};

function section(value: unknown): Section {
  const s: Input = object(value);
  const base = { id: id(s.id || null, "A section"), heading: both(s.heading, "A heading", 120) };
  const tone = () => oneOf(s.tone, tones, "The background");
  const type = oneOf(s.type, types, "The kind of section");
  switch (type) {
    case "opening":
      return { ...base, type, text: both(s.text, "The opening text", 400), layout: oneOf(s.layout, ["words", "beside", "wide"] as const, "The layout"), image: id(s.image, "The photo"), button: button(s.button) };
    case "text":
      return { ...base, type, body: both(s.body, "The text", 6000), image: id(s.image, "The photo"), side: oneOf(s.side, ["left", "right"] as const, "The photo’s side"), tone: tone() };
    case "photos":
      return {
        ...base, type, layout: oneOf(s.layout, ["even", "natural"] as const, "The layout"),
        photos: items(s.photos, "photos in a section", most.photos).map(object).map((p) => ({ image: id(p.image || null, "A photo"), caption: both(p.caption, "A caption", 160) })),
      };
    case "models":
      return {
        ...base, type, intro: both(s.intro, "The introduction", 600), show: oneOf(s.show, ["all", "some"] as const, "Which models to show"),
        models: [...new Set(items(s.models, "models in a section", most.models).map((m) => id(m || null, "A model")))],
      };
    case "facts":
      return { ...base, type, tone: tone(), facts: items(s.facts, "facts", most.facts).map(object).map((f) => ({ label: both(f.label, "A fact’s name", 60), value: both(f.value, "A fact", 80) })) };
    case "questions":
      return { ...base, type, questions: items(s.questions, "questions", most.questions).map(object).map((q) => ({ q: both(q.q, "A question", 200), a: both(q.a, "An answer", 1500) })) };
    case "quotes":
      return { ...base, type, tone: tone(), quotes: items(s.quotes, "quotes", most.quotes).map(object).map((q) => ({ words: both(q.words, "A quote", 600), who: text(q.who, "The name under a quote", 80, false), role: both(q.role, "The line under a name", 100) })) };
    case "contact":
      return { ...base, type, intro: both(s.intro, "The introduction", 600), askCompany: s.askCompany === true, askDay: s.askDay === true, thanks: both(s.thanks, "The thank-you message", 300) };
    case "action":
      return { ...base, type, text: both(s.text, "The text", 400), tone: tone(), button: button(s.button) };
  }
}

export function pageData(input: Input): PageData {
  const sections = items(input.sections, "sections on a page", most.sections).map(section);
  if (new Set(sections.map((s) => s.id)).size < sections.length) throw new Refuse(400, "Two sections have the same id.");
  return {
    inMenu: input.inMenu === true,
    name: both(input.name, "The page’s name", 40, true),
    title: both(input.title, "The search title", 70),
    description: both(input.description, "The search description", 200),
    sections,
  };
}

export function slug(value: unknown) {
  const found = text(value, "The page’s address", 60).toLowerCase();
  if (!isSlug(found)) throw new Refuse(400, "The page’s address can have letters, numbers and single dashes. “fr”, “en”, “image”, “sitemap”, “news” and “api” are kept for the site.");
  return found;
}

export function siteSettings(input: Input): SiteSettings {
  const theme = object(input.theme);
  const accent = text(theme.accent, "The colour", 7, false).toLowerCase();
  if (accent && !isColour(accent)) throw new Refuse(400, "The colour should look like #1f5fbf.");
  const instagram = text(input.instagram, "The Instagram name", 31, false).replace(/^@/, "");
  if (instagram && !/^[\w.]{1,30}$/.test(instagram)) throw new Refuse(400, "The Instagram name should be just the name, like @name.");
  const phone = text(input.phone, "The phone number", 30, false);
  if (phone && !/^\+?[\d\s().-]{5,}$/.test(phone)) throw new Refuse(400, "The phone number doesn’t look right.");
  return {
    name: text(input.name, "The site’s name", 80),
    french: input.french === true,
    theme: {
      colours: oneOf(theme.colours, Object.keys(colourSets), "The colours"),
      accent,
      type: oneOf(theme.type, Object.keys(lettering) as Theme["type"][], "The lettering"),
      size: oneOf(theme.size, ["calm", "large"] as const, "The heading size"),
      corners: oneOf(theme.corners, ["square", "round"] as const, "The corners"),
    },
    email: email(input.email, "The public email", false),
    phone,
    place: both(input.place, "The place", 120),
    instagram,
    logo: id(input.logo ?? "", "The logo"),
  };
}
