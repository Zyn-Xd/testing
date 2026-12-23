/* When a repeating invoice comes round again. Pure, so tests can run it directly. */

export const turnNames = { 1: "Every month", 3: "Every three months", 6: "Every six months", 12: "Every year" } as const;
export type Every = keyof typeof turnNames;
export const turns = [1, 3, 6, 12] as const satisfies readonly Every[];

/** The same day some months later, or the month's last day when it's shorter: 31 January is followed by 28 February, then 31 March. */
export function nextTurn(day: string, every: number, monthDay: number) {
  const at = (month: number, date: number) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 + month, date)).toISOString().slice(0, 10);
  const last = Number(at(every + 1, 0).slice(8));
  return at(every, Math.min(monthDay, last));
}
