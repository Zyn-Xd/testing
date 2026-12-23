/* Message templates and the gaps in them. No database, so the page can show a filled message while someone types. */

export const subjects = ["job", "model", "client"] as const;
export type Subject = (typeof subjects)[number];
export const subjectNames: Record<Subject, string> = { job: "A booking", model: "A model", client: "A client" };

export type Template = { id: string; name: string; about: Subject; subject: string; body: string };
export type Gap = "first name" | "name" | "agency" | "my name" | "today" | "booking" | "dates" | "call time" | "place" | "client" | "models";
const always: Gap[] = ["first name", "name", "agency", "my name", "today"];
/** The gaps each kind of message can fill. */
export const gapsFor: Record<Subject, Gap[]> = { job: [...always, "booking", "dates", "call time", "place", "client", "models"], model: always, client: always };

export type Gaps = Partial<Record<Gap, string>>;
export type Filled = { text: string; empty: string[] };

/** Puts values in the {gaps}. One we have nothing for stays as it is, and is named so nobody sends it by mistake. */
export function fill(text: string, gaps: Gaps): Filled {
  const empty = new Set<string>();
  const filled = text.replace(/\{([^{}\n]{1,30})\}/g, (whole, inside: string) => {
    const name = inside.trim().toLowerCase() as Gap;
    const value = Object.hasOwn(gaps, name) ? gaps[name] : "";
    if (value) return value;
    empty.add(whole);
    return whole;
  });
  return { text: filled, empty: [...empty] };
}
/** Gaps in a template that its kind of message can never fill, such as {dates} for a client. */
export const unknownGaps = (about: Subject, text: string) => [...new Set([...text.matchAll(/\{([^{}\n]{1,30})\}/g)].filter(([, inside]) => !gapsFor[about].includes(inside.trim().toLowerCase() as Gap)).map(([whole]) => whole))];

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";
/** Opens the person's own mail app with everything filled in. */
export const mailLink = (to: string, subject: string, body: string) => `mailto:${encodeURIComponent(to).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;
/** Some mail apps cut a link longer than this. */
export const LONG_LINK = 1900;

export const starters: Omit<Template, "id">[] = [
  { name: "Are you free?", about: "job", subject: "Are you free {dates}?", body: "Hi {first name},\n\nAre you free on {dates}? It’s for {booking}, in {place}.\n\nPlease tell me by the end of tomorrow.\n\nThank you,\n{my name}\n{agency}" },
  { name: "Your booking is confirmed", about: "job", subject: "Confirmed: {booking}", body: "Hi {first name},\n\nYou’re confirmed for {booking} on {dates}.\n\nCall time: {call time}\nWhere: {place}\n\nEverything else is on your own page. Tell me straight away if anything changes.\n\n{my name}\n{agency}" },
  { name: "Confirming with the client", about: "job", subject: "{booking}, {dates}", body: "Dear {first name},\n\nThis is to confirm {models} for {booking} on {dates}.\n\nI’ll send the call sheet separately. Please check the dates and the place, and let me know if anything is wrong.\n\nKind regards,\n{my name}\n{agency}" },
  { name: "Thank you to a client", about: "client", subject: "Thank you from {agency}", body: "Dear {first name},\n\nThank you for working with us. If you have something coming up, I’d be glad to suggest people for it.\n\nKind regards,\n{my name}\n{agency}" },
  { name: "Please update your details", about: "model", subject: "Your details with {agency}", body: "Hi {first name},\n\nPlease send me your current measurements, and tell me about any days you can’t work in the next three months.\n\nThank you,\n{my name}\n{agency}" },
];
