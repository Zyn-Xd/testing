import type { Both, Lang } from "@/lib/types";
import type { SiteDoc, SitePage } from "./types";

/** The site's own words, for everything staff don't write themselves. */
export const siteWords = {
  en: {
    skip: "Skip to the content", menu: "Menu", other: "Français",
    name: "Your name", email: "Your email", company: "Company (optional)", day: "Date you have in mind (optional)", message: "Your message", send: "Send message", sending: "Sending…", photo: "Photo of {name}", photoOf: "Photo {n} of {name}", ask: "Ask about {name}", about: "About {name}", more: "More models", before: "Previous", next: "Next", leave: "Leave this empty",
    privacy: "Only {name} sees your details, to answer you.", thanks: "Thank you. Your message has arrived.", again: "Send another message",
    failed: "That didn’t send. Check the form and try again.", often: "That’s a lot of messages. Please wait a while and try again.", offline: "No connection. Your message wasn’t sent.", preview: "This is a preview, so the form is switched off.",
  },
  fr: {
    skip: "Aller au contenu", menu: "Menu", other: "English",
    name: "Votre nom", email: "Votre e-mail", company: "Société (facultatif)", day: "Date envisagée (facultatif)", message: "Votre message", send: "Envoyer le message", sending: "Envoi…", photo: "Photo : {name}", photoOf: "Photo {n} : {name}", ask: "Se renseigner sur {name}", about: "Au sujet de {name}", more: "Autres mannequins", before: "Précédent", next: "Suivant", leave: "Laissez ce champ vide",
    privacy: "Seule l’équipe de {name} voit vos coordonnées, pour vous répondre.", thanks: "Merci. Votre message est bien arrivé.", again: "Envoyer un autre message",
    failed: "L’envoi a échoué. Vérifiez le formulaire et réessayez.", often: "Vous avez envoyé beaucoup de messages. Patientez un peu, puis réessayez.", offline: "Pas de connexion. Votre message n’a pas été envoyé.", preview: "Ceci est un aperçu : le formulaire est désactivé.",
  },
} satisfies Record<Lang, Record<string, string>>;

/** Text for an element. English shown on a French page says so, for screen readers. */
export const inLang = (lang: Lang, text: Both) => (lang === "fr" && !text.fr ? { lang: "en", children: text.en } : { children: text[lang] });

export function searchText({ settings }: SiteDoc, page: SitePage, lang: Lang) {
  const pick = (text: Both) => (lang === "fr" && text.fr) || text.en;
  const opening = page.sections.find((s) => s.type === "opening");
  return {
    title: pick(page.title) || (page.kind === "home" ? settings.name : `${pick(page.name)}, ${settings.name}`),
    description: pick(page.description) || (opening ? pick(opening.text).slice(0, 200) : "") || undefined,
  };
}
