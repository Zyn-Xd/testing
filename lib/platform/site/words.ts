import type { Both, Lang } from "@/lib/types";
import type { SiteDoc, SitePage } from "./types";

/** The site's own words, for everything staff don't write themselves. */
export const siteWords = {
  en: {
    skip: "Skip to the content", menu: "Menu", other: "Français",
    name: "Your name", email: "Your email", company: "Company (optional)", day: "Date you have in mind (optional)", message: "Your message", send: "Send message", sending: "Sending…", photo: "Photo of {name}", photoOf: "Photo {n} of {name}", ask: "Ask about {name}", about: "About {name}", more: "More models", everyone: "Everyone", boards: "Boards", find: "Find a model", findNow: "Find", nobody: "Nobody here has that name.", showAll: "Show everyone", work: "Selected work", before: "Previous", next: "Next", leave: "Leave this empty",
    news: "News", noNews: "Nothing yet. Please look again soon.", photosBack: "Earlier photos", photosOn: "More photos", photoRow: "Photos, side by side", hair: "Hair", eyes: "Eyes", anyColour: "Any", from: "Height from", to: "Height to", anyHeight: "Any height", filter: "Filter the models", filterNow: "Show", matched: "{n} models", matchedOne: "1 model", nobodyFits: "Nobody here matches that.", address: "Address", hours: "Opening hours", allCalls: "All castings", newer: "Newer", older: "Older", allNews: "All news",
    calls: "Castings", noCalls: "We aren’t casting at the moment. Please look again soon.", where: "Where", shoot: "Shoot", closes: "Apply by", applyFor: "Apply for {name}", applyNow: "Apply",
    apply: "Become a model", applyIntro: "Tell us a little about yourself.", applyAge: "You need to be {n} or older.", phone: "Phone (optional)", city: "City", born: "Date of birth", height: "Height in cm (optional)", link: "Instagram or portfolio (optional)", linkHint: "A link is enough. Please don’t send photos in a message.", about2: "Anything else? (optional)",
    guardian: "If you’re under 18", guardianHint: "We’ll only go ahead with a parent or guardian, so we need to know how to reach them.", guardianName: "Parent or guardian’s name", guardianEmail: "Parent or guardian’s email", applySend: "Send application", applied: "Thank you. Your application has arrived.",
    privacy: "Only {name} sees your details, to answer you.", thanks: "Thank you. Your message has arrived.", again: "Send another message",
    failed: "That didn’t send. Check the form and try again.", often: "That’s a lot of messages. Please wait a while and try again.", offline: "No connection. Your message wasn’t sent.", preview: "This is a preview, so the form is switched off.",
  },
  fr: {
    skip: "Aller au contenu", menu: "Menu", other: "English",
    name: "Votre nom", email: "Votre e-mail", company: "Société (facultatif)", day: "Date envisagée (facultatif)", message: "Votre message", send: "Envoyer le message", sending: "Envoi…", photo: "Photo : {name}", photoOf: "Photo {n} : {name}", ask: "Se renseigner sur {name}", about: "Au sujet de {name}", more: "Autres mannequins", everyone: "Tous", boards: "Catégories", find: "Chercher un mannequin", findNow: "Chercher", nobody: "Personne ne porte ce nom ici.", showAll: "Voir tout le monde", work: "Travaux choisis", before: "Précédent", next: "Suivant", leave: "Laissez ce champ vide",
    news: "Actualités", noNews: "Rien pour le moment. Revenez bientôt.", photosBack: "Photos précédentes", photosOn: "Photos suivantes", photoRow: "Photos, côte à côte", hair: "Cheveux", eyes: "Yeux", anyColour: "Peu importe", from: "Taille à partir de", to: "Taille jusqu’à", anyHeight: "Toutes les tailles", filter: "Filtrer les mannequins", filterNow: "Afficher", matched: "{n} mannequins", matchedOne: "1 mannequin", nobodyFits: "Personne ne correspond.", address: "Adresse", hours: "Horaires d’ouverture", allCalls: "Tous les castings", newer: "Plus récentes", older: "Plus anciennes", allNews: "Toutes les actualités",
    calls: "Castings", noCalls: "Aucun casting en ce moment. Revenez bientôt.", where: "Lieu", shoot: "Prise de vue", closes: "Date limite", applyFor: "Postuler : {name}", applyNow: "Postuler",
    apply: "Devenir mannequin", applyIntro: "Parlez-nous un peu de vous.", applyAge: "Vous devez avoir {n} ans ou plus.", phone: "Téléphone (facultatif)", city: "Ville", born: "Date de naissance", height: "Taille en cm (facultatif)", link: "Instagram ou portfolio (facultatif)", linkHint: "Un lien suffit. Merci de ne pas envoyer de photos dans un message.", about2: "Autre chose ? (facultatif)",
    guardian: "Si vous avez moins de 18 ans", guardianHint: "Nous n’avançons qu’avec l’accord d’un parent ou tuteur. Indiquez-nous comment le joindre.", guardianName: "Nom du parent ou tuteur", guardianEmail: "E-mail du parent ou tuteur", applySend: "Envoyer la candidature", applied: "Merci. Votre candidature est bien arrivée.",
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
