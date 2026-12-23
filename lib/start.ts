import type { Content, Stats } from "./types";

// The words and sizes the site starts with. Remi Cole is made up.
// Anything saved on the private page replaces these.
export const startContent: Content = {
  "name": "Remi Cole",
  "city": "London",
  "instagram": "@remicole.sample",
  "intro": {
    "en": "See my pictures and measurements, or write to me about a job.",
    "fr": "Regardez mes photos et mes mensurations, ou écrivez-moi pour un projet."
  },
  "about": {
    "en": "I started modeling at 19, after a friend asked me to stand in at a student shoot. I like jobs with movement in them, and I’m at ease on a long day with a small crew.",
    "fr": "J’ai commencé à 19 ans, quand un ami m’a demandé un remplacement sur un shooting étudiant. J’aime les projets avec du mouvement, et les longues journées en petite équipe me vont bien."
  },
  "languages": {
    "en": "I speak English and French.",
    "fr": "Je parle anglais et français."
  },
  "jobs": [
    {
      "year": "2026",
      "title": {
        "en": "Autumn lookbook",
        "fr": "Lookbook d’automne"
      },
      "short": {
        "en": "Knitwear label, studio shoot",
        "fr": "Marque de maille, en studio"
      },
      "type": "Commercial",
      "place": "London",
      "looks": "12",
      "story": {
        "en": "Twelve looks in one day on a plain background. The knits were heavy, so we kept the poses loose and let the shapes do the work. I walked between shots so the clothes never looked stiff.",
        "fr": "Douze tenues en une journée sur fond uni. Les mailles étaient lourdes, alors nous avons gardé des poses souples et laissé parler les formes. Je marchais entre les prises pour que les vêtements restent vivants."
      },
      "photos": [
        "look-2",
        "look-4",
        "full-length",
        "look-7"
      ]
    },
    {
      "year": "2026",
      "title": {
        "en": "Graduate fashion show",
        "fr": "Défilé de fin d’études"
      },
      "short": {
        "en": "Runway, four looks",
        "fr": "Défilé, quatre tenues"
      },
      "type": "Runway",
      "place": "London",
      "looks": "4",
      "story": {
        "en": "Four looks for four student designers, with under two minutes for each change. The runway was long and dark, so I kept a slow, even pace for the photographers at the end.",
        "fr": "Quatre tenues pour quatre jeunes créateurs, avec moins de deux minutes par changement. Le podium était long et sombre, alors j’ai gardé un pas lent et régulier pour les photographes au bout."
      },
      "photos": [
        "runway",
        "look-3",
        "movement"
      ]
    },
    {
      "year": "2025",
      "title": {
        "en": "Skincare campaign",
        "fr": "Campagne de soins"
      },
      "short": {
        "en": "Commercial, close-up portraits",
        "fr": "Publicité, portraits serrés"
      },
      "type": "Commercial",
      "place": "Paris",
      "looks": "2",
      "story": {
        "en": "Close portraits with almost no make-up. Most of the day was about small changes: the angle of the chin, the hands, where the light fell. We finished with one relaxed picture in color.",
        "fr": "Des portraits serrés, presque sans maquillage. La journée s’est jouée sur des détails : l’angle du menton, les mains, la lumière. Nous avons fini par une photo détendue en couleur."
      },
      "photos": [
        "close-up",
        "about",
        "commercial"
      ]
    },
    {
      "year": "2024",
      "title": {
        "en": "Magazine beauty story",
        "fr": "Série beauté pour un magazine"
      },
      "short": {
        "en": "Editorial, six pages",
        "fr": "Éditorial, six pages"
      },
      "type": "Editorial",
      "place": "London",
      "looks": "5",
      "story": {
        "en": "Six pages built around strong color. Each look had its own hair and its own mood, so I treated them as five different people.",
        "fr": "Six pages construites autour de couleurs fortes. Chaque tenue avait sa coiffure et son humeur, alors je les ai jouées comme cinq personnes différentes."
      },
      "photos": [
        "fashion",
        "hero",
        "look-1",
        "look-6"
      ]
    }
  ],
  "faq": [
    {
      "q": {
        "en": "Do you travel for work?",
        "fr": "Vous déplacez-vous ?"
      },
      "a": {
        "en": "Yes. I’m based in London and happy to travel. We agree on tickets and a place to stay before the job.",
        "fr": "Oui. J’habite à Londres et je voyage volontiers. Nous réglons les billets et le logement avant le projet."
      }
    },
    {
      "q": {
        "en": "What do you bring to a shoot?",
        "fr": "Qu’apportez-vous sur un shooting ?"
      },
      "a": {
        "en": "Plain underwear, simple black and nude shoes, and my comp card. Tell me if you need anything from my own wardrobe.",
        "fr": "Des sous-vêtements unis, des chaussures simples noires et chair, et ma carte composite. Dites-moi s’il vous faut quelque chose de ma garde-robe."
      }
    },
    {
      "q": {
        "en": "Can we use the pictures anywhere?",
        "fr": "Peut-on utiliser les photos partout ?"
      },
      "a": {
        "en": "Only in the places we agree on. If you want to use them somewhere new later, ask me first and we’ll agree a fee.",
        "fr": "Seulement là où nous l’avons convenu. Pour un nouvel usage plus tard, demandez-moi d’abord et nous fixerons un tarif."
      }
    },
    {
      "q": {
        "en": "Do you do test shoots?",
        "fr": "Faites-vous des tests ?"
      },
      "a": {
        "en": "Sometimes, when the idea is good for both our portfolios. Choose “Something else” in the form and tell me about it.",
        "fr": "Parfois, quand l’idée sert nos deux portfolios. Choisissez « Autre chose » dans le formulaire et parlez-m’en."
      }
    }
  ]
};

export const startStats: Stats = {
  Age: "24",
  Height: 178,
  Chest: 86,
  Waist: 66,
  Hips: 91,
  Inseam: 84,
  "Clothing size": "EU 36",
  "Shoe size": "EU 40",
  Eyes: "Brown",
  Hair: "Black",
  Tattoos: "None",
  Piercings: "Ears",
};

export const startEmail = "remi@example.com";
