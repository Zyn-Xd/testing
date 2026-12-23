import { notFound } from "next/navigation";
import { dayName } from "../../format";
import { Refuse } from "../../server/http";

/** Shows the "not here" page when a record is missing or belongs to someone else. */
export const found = <T>(work: Promise<T>): Promise<T> =>
  work.catch((error: unknown) => {
    if (error instanceof Refuse && error.status === 404) notFound();
    throw error;
  });
/** A page number from the address, or 1 when it makes no sense. */
export const pageNumber = (value: string | string[] | undefined) => (typeof value === "string" && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1);
export const onlyText = (value: string | string[] | undefined) => (typeof value === "string" ? value.slice(0, 120) : "");
export const daysText = (from: string | null, to: string | null) => (!from ? "" : !to || to === from ? dayName(from, "en", "short") : `${dayName(from, "en", "short")} to ${dayName(to, "en", "short")}`);
