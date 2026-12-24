export const consentKinds = ["copy", "edit", "train", "other"] as const;
export type ConsentKind = (typeof consentKinds)[number];
/** Said the same way to staff and to the model, so both know what is being asked. */
export const consentNames: Record<ConsentKind, string> = { copy: "Making a digital copy of them", edit: "Changing their pictures with AI", train: "Training AI on their pictures", other: "Another use of their pictures" };
export const consentAsks: Record<ConsentKind, string> = { copy: "Make a digital copy of you", edit: "Change your pictures with AI", train: "Train AI on your pictures", other: "Use your pictures in another way" };

export type Consent = { id: string; kind: ConsentKind; who: string; what: string; pay: string; from_on: string; until: string; asked_at: number; asked_by: string; answer: "yes" | "no" | null; note: string; answered_at: number | null; ended_at: number | null };
export type ConsentState = "waiting" | "yes" | "later" | "no" | "ended" | "over";
export const consentStates: Record<ConsentState, string> = { waiting: "Waiting for an answer", yes: "Agreed", later: "Agreed, not started", no: "Said no", ended: "Taken back", over: "Ran out" };

/** Only "yes" means it may be done today. */
export function consentState({ answer, ended_at, from_on, until }: Pick<Consent, "answer" | "ended_at" | "from_on" | "until">, today: string): ConsentState {
  if (ended_at) return "ended";
  if (answer === "no") return "no";
  if (until < today) return "over";
  if (!answer) return "waiting";
  return from_on > today ? "later" : "yes";
}
