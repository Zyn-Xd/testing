import { FRESH_DAYS, isFresh, type MaskedBank, maskText } from "@/lib/platform/money/bank-rules";
import type { Owed } from "@/lib/platform/money/pay-runs";
import type { Choice } from "./run-form";

/** Worked out on the server, because it depends on the time. */
export const freshText = (bank: MaskedBank) => `Bank details ${bank.changed_by === "model" ? "changed by the model" : "changed by your team"} in the last ${FRESH_DAYS} days. Check with them first.`;
export const choiceOf = (now: number) => ({ id, name, owed, ready, bank, drafts }: Owed): Choice => ({
  id, name, owed, ready,
  bank: bank ? `${maskText(bank)}.` : "No bank details yet.",
  warn: [bank && isFresh(bank.changed_at, now) && freshText(bank), drafts > 0 && "Already on another draft run."].filter(Boolean).join(" "),
});
