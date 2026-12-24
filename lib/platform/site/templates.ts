import type { Both } from "@/lib/types";
import { newSection } from "./start";
import type { PageKind, Section, SectionOf, SectionType, SiteButton } from "./types";

const both = (en = "", fr = ""): Both => ({ en, fr });
/** Words that must be replaced. The site can’t be published while any are left: see `placeholders` in rules.ts. */
const replace = (en: string, fr: string) => both(`[Replace: ${en}]`, `[À remplacer : ${fr}]`);

/** The pages a layout’s buttons can lead to. */
export type Around = { id: string; kind: PageKind }[];
const make = <T extends SectionType>(type: T, heading: Both, part: Partial<SectionOf<T>> = {}) => ({ ...newSection(type, heading), ...part }) as Section;
const toPage = (pages: Around, kind: PageKind, label: Both): SiteButton => {
  const page = pages.find((p) => p.kind === kind);
  return page ? { label, to: `page:${page.id}` } : { label: both(), to: "" };
};
const write = both("Get in touch", "Contactez-nous");
const getInTouch = (pages: Around) => make("action", write, { button: toPage(pages, "contact", both("Send a message", "Envoyer un message")) });

/**
 * Ready-made layouts for whole pages. They choose sections and say what belongs in each place, but never state a fact:
 * whatever only the agency knows is a placeholder, or an empty photo that publishing asks for.
 */
export const templates = [
  {
    id: "home", kind: "home", name: "Home, models first", words: "Your name, a choice of models, a photo with words, and the latest news.",
    sections: (pages: Around) => [
      make("opening", replace("your agency’s name, or one line that says who you are", "le nom de l’agence, ou une phrase qui dit qui vous êtes"), { text: replace("who you represent and who books you, in a sentence or two", "qui vous représentez et qui vous réserve, en une ou deux phrases") }),
      make("models", both("Models", "Mannequins"), { limit: 8, button: toPage(pages, "roster", both("See everyone", "Voir tout le monde")) }),
      make("split", replace("what makes working with you different", "ce qui vous distingue"), { body: replace("two or three plain sentences about how you work", "deux ou trois phrases simples sur votre façon de travailler"), button: toPage(pages, "about", both("About us", "À propos")) }),
      make("news", both("News", "Actualités")),
      getInTouch(pages),
    ],
  },
  {
    id: "home-words", kind: "home", name: "Home, words first", words: "One big statement, what you do, your clients, then a way to write to you.",
    sections: (pages: Around) => [
      make("opening", replace("your agency’s name", "le nom de l’agence")),
      make("statement", both(), { words: replace("the one thing a client should remember about you", "la seule chose qu’un client doit retenir de vous") }),
      make("services", both("What we do", "Ce que nous faisons"), { services: [1, 2, 3].map(() => ({ name: replace("something you do", "un de vos services"), text: replace("one sentence about it", "une phrase à ce sujet"), image: "" })) }),
      make("clients", both("Clients", "Clients"), { clients: [{ name: "[Replace: a real client, with their permission]", image: "" }] }),
      getInTouch(pages),
    ],
  },
  {
    id: "about", kind: "about", name: "About", words: "Your story, a photo with words, and the people who work with you.",
    sections: (pages: Around) => [
      make("text", both("About", "À propos"), { body: replace("how the agency began, where you are and who you work with", "comment l’agence a commencé, où vous êtes et avec qui vous travaillez") }),
      make("split", replace("how you look after models", "comment vous accompagnez les mannequins"), { body: replace("what a model can expect from you", "ce qu’un mannequin peut attendre de vous") }),
      make("team", both("The team", "L’équipe"), { people: [{ name: "[Replace: a name]", role: replace("what they do", "son rôle"), text: both(), image: "" }] }),
      getInTouch(pages),
    ],
  },
  {
    id: "become", kind: "custom", name: "Become a model", words: "Who you look for, what happens after applying, open castings and common questions.",
    sections: (): Section[] => [
      make("opening", both("Become a model", "Devenir mannequin"), { text: replace("who you are looking for at the moment", "qui vous recherchez en ce moment"), button: { label: both("Apply", "Postuler"), to: "site:apply" } }),
      make("steps", both("How it works", "Comment ça se passe"), {
        steps: [
          { name: both("You apply", "Vous postulez"), text: replace("what to write and which photos to link to", "quoi écrire et quelles photos mettre en lien") },
          { name: both("We look at it", "Nous étudions votre candidature"), text: replace("how long it takes and how you answer", "le délai et la façon dont vous répondez") },
          { name: both("We meet", "Nous nous rencontrons"), text: replace("where you meet, and who can come along", "où a lieu la rencontre et qui peut venir") },
        ],
      }),
      make("calls", both("Open castings", "Castings ouverts")),
      make("questions", both("Questions", "Questions"), {
        questions: [
          { q: both("Do I need experience?", "Faut-il de l’expérience ?"), a: replace("your answer", "votre réponse") },
          { q: both("What if I am under 18?", "Et si j’ai moins de 18 ans ?"), a: replace("your answer, including how you involve a parent or guardian", "votre réponse, et comment vous associez un parent ou tuteur") },
          { q: both("Does it cost anything?", "Est-ce payant ?"), a: replace("your answer", "votre réponse") },
        ],
      }),
    ],
  },
  {
    id: "contact", kind: "contact", name: "Contact", words: "The contact form, your address and opening hours.",
    sections: (): Section[] => [
      make("contact", both("Contact", "Contact"), { intro: replace("what to write to you about, and how soon you answer", "pourquoi vous écrire, et sous quel délai vous répondez") }),
      make("hours", both("Visit us", "Nous rendre visite"), { address: replace("your address, on a few lines", "votre adresse, sur quelques lignes"), days: [{ name: both("Monday to Friday", "Du lundi au vendredi"), hours: replace("your hours", "vos horaires") }], tone: "tinted" }),
    ],
  },
  {
    id: "services", kind: "custom", name: "Services", words: "What you offer, how a booking goes, clients, and a way to write to you.",
    sections: (pages: Around) => [
      make("services", both("Services", "Services"), { intro: replace("who these services are for", "à qui s’adressent ces services"), services: [1, 2, 3].map(() => ({ name: replace("a service", "un service"), text: replace("what is included", "ce qui est compris"), image: "" })) }),
      make("steps", both("How a booking goes", "Comment se passe une réservation"), {
        tone: "tinted",
        steps: [
          { name: both("Tell us what you need", "Dites-nous ce qu’il vous faut"), text: replace("what you need to know from a client", "ce que le client doit vous indiquer") },
          { name: both("See who fits", "Découvrez les profils"), text: replace("what you send back, and when", "ce que vous envoyez, et quand") },
          { name: both("Book", "Réservez"), text: replace("what happens once they choose", "la suite, une fois le choix fait") },
        ],
      }),
      getInTouch(pages),
    ],
  },
  {
    id: "roster", kind: "roster", name: "Models", words: "Everyone on your website, with filters visitors can use.",
    sections: (pages: Around) => [make("models", both("Models", "Mannequins"), { filters: true }), getInTouch(pages)],
  },
] as const satisfies readonly { id: string; kind: PageKind; name: string; words: string; sections: (pages: Around) => Section[] }[];
export type TemplateId = (typeof templates)[number]["id"];
