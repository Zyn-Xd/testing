import { portion } from "../money/sums.ts";

/* Sums for timesheets. No database, so the page, the spreadsheet and the invoice all agree. */

export type HourLine = { id: string; model_id: string; day: string; starts: string; ends: string; break_minutes: number; note: string };
/** `day_minutes` is a full day's work. Time beyond it is overtime, paid at `rate` hundredths of a percent of the usual hour. */
export type HourRules = { day_minutes: number; rate: number };

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
/** Minutes worked. An end at or before the start is the next morning. */
export function worked({ starts, ends, break_minutes }: Pick<HourLine, "starts" | "ends" | "break_minutes">) {
  const length = minutesOf(ends) - minutesOf(starts);
  return (length > 0 ? length : length + 1440) - break_minutes;
}
export const overtime = (line: Pick<HourLine, "starts" | "ends" | "break_minutes">, { day_minutes }: HourRules) => Math.max(worked(line) - day_minutes, 0);

/** 570 as "9 h 30 min". */
export function lengthText(minutes: number) {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours > 0 && `${hours} h`, rest > 0 && `${rest} min`].filter(Boolean).join(" ") || "0 h";
}

/** One model's totals. The fee covers `days` full days, so an hour is worth the fee shared over all of them. It is rounded once, at the end. */
export function hourSums(lines: HourLine[], rules: HourRules, fee: number, days: number) {
  const over = lines.reduce((sum, line) => sum + overtime(line, rules), 0);
  return { worked: lines.reduce((sum, line) => sum + worked(line), 0), over, pay: portion(fee, over * rules.rate, days * rules.day_minutes * 10_000) };
}
