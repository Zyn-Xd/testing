import { isDay } from "../format";
import { Refuse } from "../server/http";

/** Reads one field from what a visitor sent, or refuses with a message that is safe to show. */
export type Input = Record<string, unknown>;

export function text(value: unknown, what: string, max: number, required = true) {
  const found = typeof value === "string" ? value.trim() : "";
  if (required && !found) throw new Refuse(400, `${what} is empty.`);
  if (found.length > max) throw new Refuse(400, `${what} is too long. Keep it under ${max} characters.`);
  return found;
}
export function email(value: unknown, what = "The email address", required = true) {
  const found = text(value, what, 200, required).toLowerCase();
  if (found && !/^[^\s@<>&"',;]+@[^\s@<>&"',;]+\.[^\s@<>&"',;]+$/.test(found)) throw new Refuse(400, `${what} doesn’t look right.`);
  return found;
}
export function oneOf<T extends string>(value: unknown, options: readonly T[], what: string): T {
  const found = options.find((option) => option === value);
  if (found === undefined) throw new Refuse(400, `${what} isn’t one of the choices.`);
  return found;
}
export function whole(value: unknown, what: string, min: number, max: number) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) throw new Refuse(400, `${what} should be a whole number from ${min} to ${max}.`);
  return value;
}
export function day(value: unknown, what: string, required = true): string | null {
  if (!required && (value === null || value === undefined || value === "")) return null;
  if (!isDay(value)) throw new Refuse(400, `${what} isn’t a date.`);
  return value;
}
export function items(value: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new Refuse(400, `You can have up to ${max} ${what}.`);
  return value;
}
export const object = (value: unknown): Input => (value && typeof value === "object" && !Array.isArray(value) ? (value as Input) : {});
