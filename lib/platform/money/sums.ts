/*
 * Every sum in the money module.
 *
 * THE ROUNDING RULE: amounts are whole pence. Each line is rounded once for its price and once for its tax, to the nearest
 * penny, with exactly half a penny going up. Totals add up the rounded lines and are never rounded again.
 * A part of something that was already rounded (a credit, a commission) is worked out so that all its parts add back up to the whole.
 *
 * Quantities and percentages are whole hundredths: 150 is 1.5 days, 2000 is 20%. The database checks the same rule.
 */

/** amount × of ÷ outOf, to the nearest whole number, half going up. Nothing here is ever below zero. */
export function portion(amount: number, of: number, outOf: number) {
  const [top, bottom] = [BigInt(amount) * BigInt(of), BigInt(outOf)];
  return Number((top * BigInt(2) + bottom) / (bottom * BigInt(2))); // BigInt, because the product can pass what a number holds exactly.
}
export const percent = (amount: number, rate: number) => portion(amount, rate, 10_000);

export type Priced = { quantity: number; unit_price: number; tax_rate: number };
/** The price each after money off. It is rounded once, so the paper’s price times its quantity is still the line’s amount. */
export const afterDiscount = (price: number, discount: number) => price - percent(price, discount);

export type Sum = { net: number; tax: number };

export function lineSums({ quantity, unit_price, tax_rate }: Priced): Sum {
  const net = portion(unit_price, quantity, 100);
  return { net, tax: percent(net, tax_rate) };
}
export function totals(lines: Sum[]) {
  const net = lines.reduce((sum, line) => sum + line.net, 0);
  const tax = lines.reduce((sum, line) => sum + line.tax, 0);
  return { net, tax, total: net + tax };
}
/** The tax on a document split by rate, highest first. */
export function taxByRate(lines: (Sum & { tax_rate: number })[]) {
  const rates = [...new Set(lines.map((line) => line.tax_rate))].sort((a, b) => b - a);
  return rates.map((rate) => {
    const { net, tax } = totals(lines.filter((line) => line.tax_rate === rate));
    return { rate, net, tax };
  });
}

/**
 * The tax given back when `amount` more of a line's net is credited. It's the tax due back on everything credited so far, less
 * what was already given back, so crediting a line in any number of steps returns exactly the tax that was charged.
 */
export function creditTax(line: Sum, before: Sum, amount: number) {
  return line.net ? portion(line.tax, before.net + amount, line.net) - before.tax : 0;
}

/** Splits a model's fee into the agency's commission and the model's share. */
export function split(net: number, rate: number) {
  const fee = percent(net, rate);
  return { fee, share: net - fee };
}

export type Status = "draft" | "sent" | "part paid" | "paid" | "overdue" | "credited" | "void" | "accepted" | "declined" | "expired";
type Standing = { kind: string; state: string; due_on: string | null; total: number; paid?: number; credited?: number };

/** What to call a document today. Payments decide it, never a saved word. The due day itself isn't late. */
export function statusOf({ kind, state, due_on, total, paid = 0, credited = 0 }: Standing, today: string): Status {
  if (state === "draft" || state === "void" || state === "accepted" || state === "declined") return state;
  const late = due_on !== null && due_on < today;
  if (kind === "quote") return late ? "expired" : "sent";
  if (kind === "credit") return "sent";
  if (total - credited - paid <= 0) return credited >= total ? "credited" : "paid";
  if (late) return "overdue";
  return paid > 0 ? "part paid" : "sent";
}

const names = { quote: "QUO", invoice: "INV", credit: "CN" };
export const numberText = (kind: keyof typeof names, number: number | null) => (number === null ? "Draft" : `${names[kind]}-${String(number).padStart(4, "0")}`);

/** 1750 as "17.5", for quantities and percentages. */
export const hundredths = (value: number) => String(value / 100);

export const addDays = (day: string, days: number) => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);
