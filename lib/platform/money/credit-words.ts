import { moneyText } from "../money.ts";

/* Apart from credit-terms.ts, so the editor can warn as someone types. */

export type Credit = { client_id: string; name: string; credit_limit: number | null; on_stop: number; reason: string; owed: number };
export const isOver = ({ credit_limit, owed }: Pick<Credit, "credit_limit" | "owed">) => credit_limit !== null && owed > credit_limit;

/** What to say before more work or another invoice. `more` is an amount about to be added. */
export function creditWarnings(credit: Credit | null, currency: string, more = 0) {
  if (!credit) return [];
  const { name, credit_limit, on_stop, reason, owed } = credit;
  const money = (amount: number) => moneyText(amount, currency);
  return [
    ...(on_stop ? [`${name} is on stop: ${reason}`] : []),
    ...(isOver(credit) ? [`${name} owes ${money(owed)}, over their limit of ${money(credit_limit!)}.`] : credit_limit !== null && more > 0 && owed + more > credit_limit ? [`${name} owes ${money(owed)}. With this they’d owe ${money(owed + more)}, over their limit of ${money(credit_limit)}.`] : []),
  ];
}
