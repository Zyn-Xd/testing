import type { Both } from "@/lib/types";
import { newId } from "../secrets";
import type { Org } from "../types";
import type { PageKind, Section, SectionType, SitePage, SiteSettings } from "./types";

const both = (en = "", fr = ""): Both => ({ en, fr });
const noButton = () => ({ label: both(), to: "" });

/** A new section with nothing in it yet. */
export function newSection(type: SectionType, heading = both()): Section {
  const base = { id: newId(), heading };
  switch (type) {
    case "opening": return { ...base, type, text: both(), layout: "words", image: "", button: noButton() };
    case "text": return { ...base, type, body: both(), image: "", side: "right", tone: "plain" };
    case "photos": return { ...base, type, layout: "even", photos: [] };
    case "models": return { ...base, type, intro: both(), show: "all", models: [] };
    case "facts": return { ...base, type, tone: "tinted", facts: [] };
    case "questions": return { ...base, type, questions: [] };
    case "quotes": return { ...base, type, tone: "plain", quotes: [] };
    case "contact": return { ...base, type, intro: both(), askCompany: true, askDay: true, thanks: both() };
    case "action": return { ...base, type, text: both(), tone: "strong", button: noButton() };
    case "statement": return { ...base, type, tone: "plain", words: both(), align: "left" };
    case "split": return { ...base, type, tone: "tinted", body: both(), image: "", side: "left", button: noButton() };
    case "services": return { ...base, type, intro: both(), layout: "list", services: [] };
    case "steps": return { ...base, type, tone: "plain", intro: both(), steps: [] };
    case "team": return { ...base, type, intro: both(), people: [] };
    case "clients": return { ...base, type, tone: "plain", intro: both(), clients: [] };
    case "hours": return { ...base, type, tone: "plain", address: both(), days: [], note: both() };
    case "news": return { ...base, type, intro: both(), count: 3 };
    case "calls": return { ...base, type, intro: both(), count: 6 };
  }
}

/** The first sections of each kind of page. Nothing is made up: whatever only the workspace knows is left empty. */
export function newPage(kind: PageKind, slug: string, name: Both): SitePage {
  const sections: Record<PageKind, () => Section[]> = {
    home: () => [newSection("opening", name)],
    about: () => [newSection("text", name)],
    // The filters only show once the models’ public details differ.
    roster: () => [{ ...newSection("models", name), filters: true } as Section],
    contact: () => [newSection("contact", name)],
    custom: () => [newSection("text", name)],
  };
  return { id: newId(), kind, slug, inMenu: true, name, title: both(), description: both(), sections: sections[kind]() };
}

/** The ways a new website can begin. Each only decides which pages and sections are there, so all of it can be changed later. */
export const layouts = [
  { id: "agency", name: "Agency", words: "Home, about, models and contact. The home page shows your models." },
  { id: "roster", name: "Models first", words: "Your models open the site, with questions clients ask and one contact page." },
  { id: "story", name: "Tell your story", words: "Home, about, services, models and contact, with room for facts and what people say." },
  { id: "single", name: "One page", words: "Everything on one page. Good for a small roster or one person." },
] as const;
export type Layout = (typeof layouts)[number]["id"];

export function newSite(org: Org, layout: Layout = "agency"): { settings: SiteSettings; pages: SitePage[] } {
  const models = both("Models", "Mannequins");
  const about = newPage("about", "about", both("About", "À propos"));
  const roster = newPage("roster", "models", models);
  const contact = newPage("contact", "contact", both("Contact", "Contact"));
  const opening = () => newSection("opening", both(org.name));
  const home = (...sections: Section[]): SitePage => ({ ...newPage("home", "", both("Home", "Accueil")), sections });
  const getInTouch = (): Section => ({ id: newId(), type: "action", heading: both("Get in touch", "Contactez-nous"), text: both(), tone: "strong", button: { label: both("Send a message", "Envoyer un message"), to: `page:${contact.id}` } });
  const questions = () => newSection("questions", both("Questions", "Questions"));
  const pages: Record<Layout, () => SitePage[]> = {
    agency: () => [home(opening(), newSection("models", models), getInTouch()), about, roster, contact],
    roster: () => [home(newSection("models", both(org.name)), questions(), getInTouch()), contact],
    story: () => [
      home(opening(), newSection("facts", both("In short", "En bref")), newSection("models", models), newSection("quotes", both("What people say", "Ce qu’on dit de nous")), getInTouch()),
      about, newPage("custom", "services", both("Services", "Services")), roster, contact,
    ],
    single: () => [{ ...home(opening(), newSection("text", both("About", "À propos")), newSection("models", models), newSection("contact", both("Contact", "Contact"))), inMenu: false }],
  };
  return {
    settings: { name: org.name, french: false, theme: { colours: "gallery", accent: "", type: "display", size: "large", corners: "square" }, email: "", phone: "", place: both(), instagram: "" },
    pages: pages[layout](),
  };
}
