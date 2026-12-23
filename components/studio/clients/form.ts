import type { FormEvent } from "react";

/** What was typed, by field name. */
export function typed(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
}
