import type { Booking, JobRecord } from "../types";

export const orders = ["Newest first", "Oldest first", "Job date", "Name"] as const;
export type Order = (typeof orders)[number];

const plain = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Every word has to appear somewhere in the request or its notes. Accents and capitals don't matter. */
export function search(bookings: Booking[], records: Record<number, JobRecord>, words: string) {
  const wanted = plain(words).split(/\s+/).filter(Boolean);
  if (!wanted.length) return bookings;
  return bookings.filter(({ id, data }) => {
    const text = plain([data.name, data.company, data.email, data.job, data.place, data.date, data.message, records[id]?.notes ?? ""].join(" "));
    return wanted.every((word) => text.includes(word));
  });
}

const compare: Record<Order, (a: Booking, b: Booking) => number> = {
  "Newest first": (a, b) => b.at - a.at,
  "Oldest first": (a, b) => a.at - b.at,
  // Requests without a date go last.
  "Job date": (a, b) => (a.data.date || "9999").localeCompare(b.data.date || "9999") || b.at - a.at,
  "Name": (a, b) => a.data.name.localeCompare(b.data.name) || b.at - a.at,
};
export const sorted = (bookings: Booking[], order: Order) => [...bookings].sort(compare[order]);
