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
  }
}

/** The first sections of each kind of page. Nothing is made up: whatever only the workspace knows is left empty. */
export function newPage(kind: PageKind, slug: string, name: Both): SitePage {
  const sections: Record<PageKind, () => Section[]> = {
    home: () => [newSection("opening", name)],
    about: () => [newSection("text", name)],
    roster: () => [newSection("models", name)],
    contact: () => [newSection("contact", name)],
    custom: () => [newSection("text", name)],
  };
  return { id: newId(), kind, slug, inMenu: true, name, title: both(), description: both(), sections: sections[kind]() };
}

export function newSite(org: Org): { settings: SiteSettings; pages: SitePage[] } {
  const roster = newPage("roster", "models", both("Models", "Mannequins"));
  const contact = newPage("contact", "contact", both("Contact", "Contact"));
  const home = { ...newPage("home", "", both("Home", "Accueil")), sections: [newSection("opening", both(org.name)), newSection("models", both("Models", "Mannequins"))] };
  home.sections.push({ id: newId(), type: "action", heading: both("Get in touch", "Contactez-nous"), text: both(), tone: "strong", button: { label: both("Send a message", "Envoyer un message"), to: `page:${contact.id}` } });
  return {
    settings: { name: org.name, french: false, theme: { colours: "gallery", accent: "", type: "display", size: "large", corners: "square" }, email: "", phone: "", place: both(), instagram: "" },
    pages: [home, newPage("about", "about", both("About", "À propos")), roster, contact],
  };
}
