/* The three things someone can say on the day, and whether they're late. No database, so it can be tested alone. */

export const steps = ["way", "here", "done"] as const;
export type Step = (typeof steps)[number];
export const stepNames: Record<Step, string> = { way: "On the way", here: "Here", done: "Finished" };
/** The words a model taps. */
export const ownStepNames: Record<Step, string> = { way: "I’m on my way", here: "I’m here", done: "I’ve finished" };
/** What can still be said. Something further on makes the earlier ones pointless. */
export const stepsLeft = (said: { step: Step }[]) => steps.slice(Math.max(-1, ...said.map(({ step }) => steps.indexOf(step))) + 1);

/** How long someone can take back what they tapped. */
export const TAKE_BACK_STEP = 10 * 60_000;

export const clockIn = (timezone: string, at: number) => new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

/** When something was said. A time before they came is from after midnight. */
export function whenSaid(mark: { step: Step; clock: string }, said: { step: Step; clock: string }[]) {
  const here = said.find(({ step }) => step === "here");
  return mark.step === "done" && here && mark.clock < here.clock ? `${mark.clock} the next morning` : mark.clock;
}

/** `after` is how many minutes past the call time: when they came, or now if nobody has said they're there. */
export type Lateness = { kind: "waiting" | "came"; after: number } | null;
type Facts = { said: { step: Step; clock: string }[]; call: string; day: string; now: { day: string; clock: string }; over?: boolean };
export function lateness({ said, call, day, now, over = false }: Facts): Lateness {
  if (!call) return null;
  const here = said.find(({ step }) => step === "here");
  if (here) return here.clock > call ? { kind: "came", after: minutes(here.clock) - minutes(call) } : null;
  // Someone who finished was there, even if they never said so. On other days there's nobody to wait for.
  if (over || day !== now.day || said.some(({ step }) => step === "done")) return null;
  return now.clock > call ? { kind: "waiting", after: minutes(now.clock) - minutes(call) } : null;
}
