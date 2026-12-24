import { moneyText } from "../money.ts";
import { split } from "../money/sums.ts";
import { datesText, shortDay } from "./days.ts";

/** Everything a deal memo says. What comes from the booking is copied in when it is sent. */
export type Memo = {
  title: string; client: string; starts_on: string; ends_on: string | null; location: string; call_time: string;
  usage_media: string; usage_territory: string; usage_length: string; usage_until: string | null;
  currency: string; fee: number; commission: number;
  work: string; hours: string; expenses: string; pay_days: number; other: string;
};
/** What staff write. The rest is read from the booking. */
export type MemoWords = Pick<Memo, "work" | "hours" | "expenses" | "pay_days" | "other" | "commission">;
export type MemoState = "waiting" | "yes" | "no" | "withdrawn";
export type SentMemo = { id: string; model_id: string; memo: Memo; sent_at: number; sent_by: string; state: MemoState; note: string; answered_at: number | null };
export const memoStates: Record<MemoState, string> = { waiting: "Waiting for an answer", yes: "Accepted", no: "Turned down", withdrawn: "Taken back" };

/** The memo as lines to read, in the order someone would ask. Empty parts are left out. */
export function memoLines(memo: Memo): [string, string][] {
  const { fee, share } = split(memo.fee, memo.commission);
  const money = (amount: number) => moneyText(amount, memo.currency);
  const usage = [memo.usage_media, memo.usage_territory, memo.usage_length, memo.usage_until && `until ${shortDay(memo.usage_until)}`].filter(Boolean).join(", ");
  const lines: [string, string][] = [
    ["Job", memo.title], ["Client", memo.client], ["Dates", datesText(memo.starts_on, memo.ends_on)], ["Where", memo.location], ["Call time", memo.call_time], ["What you’ll do", memo.work], ["Hours", memo.hours],
    ["Fee", money(memo.fee)], ["Agency’s commission", memo.commission ? `${memo.commission / 100}%, which is ${money(fee)}` : "None"], ["What you get", `${money(share)} before tax`],
    ["Expenses", memo.expenses], ["Paid within", memo.pay_days === 1 ? "1 day of the job" : `${memo.pay_days} days of the job`], ["How the pictures are used", usage || "Not agreed yet. Ask before you say yes."], ["Anything else", memo.other],
  ];
  return lines.filter(([, value]) => value);
}

const followed = { title: "the name", client: "the client", starts_on: "the dates", ends_on: "the dates", location: "the place", call_time: "the call time", usage_media: "the usage", usage_territory: "the usage", usage_length: "the usage", usage_until: "the usage", fee: "the fee" } as const;
/** What is different on the booking now, so staff know to send a new memo. */
export const memoChanges = (sent: Memo, now: Pick<Memo, keyof typeof followed>) =>
  [...new Set((Object.keys(followed) as (keyof typeof followed)[]).filter((key) => (sent[key] ?? "") !== (now[key] ?? "")).map((key) => followed[key]))];
