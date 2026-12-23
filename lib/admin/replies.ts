import type { BookingRequest, JobRecord, Lang } from "../types";

type Facts = { request: BookingRequest; record?: JobRecord; day: string; me: string };
type Reply = { name: string; subject: (facts: Facts) => string; body: (facts: Facts) => string };

const fee = (record?: JobRecord) => (record?.fee ? `£${record.fee.toLocaleString("en-GB")}` : "");
const list = (lines: (string | false | undefined)[]) => lines.filter(Boolean).join("\n");

/** Each reply in the language the client read the site in. */
const replies: Record<Lang, Reply[]> = {
  en: [
    { name: "Blank", subject: ({ day }) => `Your booking request${day && ` for ${day}`}`, body: () => "" },
    {
      name: "Ask for details",
      subject: ({ day }) => `A few questions about your booking${day && ` for ${day}`}`,
      body: ({ request }) => `Thank you for your request. Before I say yes, could you tell me:\n\n${list([!request.date && "- the date", !request.place && "- where it is", !request.length && "- how long you need me", !request.budget && "- the budget", !request.uses && "- where the pictures will be used, and for how long", "- who else is on the team"])}`,
    },
    {
      name: "Confirm",
      subject: ({ day }) => `Booking confirmed${day && `: ${day}`}`,
      body: ({ request, record, day }) => `I’m happy to confirm this job.\n\n${list([day && `Date: ${day}`, record?.call && `Call time: ${record.call}`, request.place && `Place: ${request.place}`, request.length && `Length: ${request.length}`, fee(record) && `Fee: ${fee(record)}`])}\n\nPlease reply to say this is all correct.`,
    },
    { name: "Say no", subject: ({ day }) => `Your booking request${day && ` for ${day}`}`, body: () => "Thank you for thinking of me. I can’t take this job, but I’d be glad to hear from you about the next one." },
    { name: "Ask for payment", subject: ({ day }) => `Payment for our job${day && ` on ${day}`}`, body: ({ record }) => `Thank you again for the job. I haven’t seen the payment${fee(record) && ` of ${fee(record)}`} yet. Could you tell me when to expect it?` },
  ],
  fr: [
    { name: "Blank", subject: ({ day }) => `Votre demande${day && ` pour le ${day}`}`, body: () => "" },
    {
      name: "Ask for details",
      subject: ({ day }) => `Quelques questions sur votre projet${day && ` du ${day}`}`,
      body: ({ request }) => `Merci pour votre demande. Avant de confirmer, pourriez-vous me préciser :\n\n${list([!request.date && "- la date", !request.place && "- le lieu", !request.length && "- la durée", !request.budget && "- le budget", !request.uses && "- l’utilisation des images, et pour combien de temps", "- qui compose l’équipe"])}`,
    },
    {
      name: "Confirm",
      subject: ({ day }) => `Réservation confirmée${day && ` : ${day}`}`,
      body: ({ request, record, day }) => `Je vous confirme ce projet avec plaisir.\n\n${list([day && `Date : ${day}`, record?.call && `Heure d’arrivée : ${record.call}`, request.place && `Lieu : ${request.place}`, fee(record) && `Tarif : ${fee(record)}`])}\n\nMerci de me répondre pour valider ces informations.`,
    },
    { name: "Say no", subject: ({ day }) => `Votre demande${day && ` pour le ${day}`}`, body: () => "Merci d’avoir pensé à moi. Je ne peux pas accepter ce projet, mais n’hésitez pas à me réécrire pour le prochain." },
    { name: "Ask for payment", subject: ({ day }) => `Paiement de notre projet${day && ` du ${day}`}`, body: ({ record }) => `Merci encore pour ce projet. Je n’ai pas encore reçu le paiement${fee(record) && ` de ${fee(record)}`}. Pourriez-vous me dire quand il est prévu ?` },
  ],
};
export const replyNames = replies.en.map((r) => r.name);

/** A link that opens the reply in the mail app, ready to edit. */
export function replyLink(name: string, facts: Facts) {
  const { request, me } = facts;
  const reply = replies[request.lang].find((r) => r.name === name) ?? replies[request.lang][0];
  const [hello, bye] = request.lang === "fr" ? ["Bonjour", "Bien à vous,"] : ["Hi", "Best wishes,"];
  const body = reply.body(facts);
  const text = `${hello} ${request.name},\n\n${body && `${body}\n\n${bye}\n${me}`}`;
  // Mail apps expect line breaks as CRLF.
  return `mailto:${encodeURIComponent(request.email).replace("%40", "@")}?subject=${encodeURIComponent(reply.subject(facts))}&body=${encodeURIComponent(text.replaceAll("\n", "\r\n"))}`;
}
