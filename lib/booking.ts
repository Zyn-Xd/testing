import { budgetText, dayName, translate } from "./format";
import { slotByKey } from "./photos";
import type { BookingRequest, Lang } from "./types";
import type { Draft } from "@/components/site/booking-state";

const pictureNames = (picks: string[], lang: Lang = "en") => picks.map((key) => translate(lang, slotByKey(key)?.title ?? "")).join(", ");

/** What gets sent. Answers stay in English, whichever language the visitor reads. */
export const toRequest = (draft: Draft, picks: string[], lang: Lang): BookingRequest => ({
  ...draft,
  uses: draft.uses.join(", "),
  budget: budgetText(draft.budget),
  pictures: pictureNames(picks),
  lang,
});

export type SummaryLine = { name: string; value: string };
export function summary(draft: Draft, picks: string[], lang: Lang): SummaryLine[] {
  const say = (text: string) => (text ? translate(lang, text) : "");
  return [
    { name: "Job", value: say(draft.job) },
    { name: "Used in", value: draft.uses.map(say).join(", ") },
    { name: "Date", value: draft.date ? dayName(draft.date, lang, "short") : "" },
    { name: "Place", value: draft.place },
    { name: "Length", value: say(draft.length) },
    { name: "Budget", value: budgetText(draft.budget, lang) },
    { name: "From", value: [draft.name, draft.company].map((v) => v.trim()).filter(Boolean).join(", ") },
    { name: "Pictures", value: pictureNames(picks, lang) },
  ];
}

export function asText(draft: Draft, picks: string[], lang: Lang) {
  const lines = summary(draft, picks, lang).map(({ name, value }) => `${translate(lang, name)}: ${value || translate(lang, "not decided")}`);
  return `${lines.join("\n")}\n${translate(lang, "Email")}: ${draft.email.trim()}\n\n${draft.message.trim()}`;
}

export type Needed = "name" | "email" | "message";
const checks: Record<Needed, { ok: (value: string) => boolean; error: string }> = {
  name: { ok: Boolean, error: "Add your name" },
  email: { ok: (value) => /^\S+@\S+\.\S+$/.test(value), error: "Add an email address I can reply to" },
  message: { ok: Boolean, error: "Add a line or two about the job" },
};
export const problems = (draft: Draft) => (Object.keys(checks) as Needed[]).filter((key) => !checks[key].ok(draft[key].trim()));
export const problemText = (key: Needed) => checks[key].error;
