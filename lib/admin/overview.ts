import type { Booking, JobRecord } from "../types";

const DAY = 86_400_000;

export type Overview = {
  waiting: Booking[];
  upcoming: Booking[];
  unpaid: Booking[];
  agreed: number;
  paid: number;
  /** Booked jobs out of all requests, as a whole percentage. Null until there is a request. */
  bookedShare: number | null;
  recent: number;
  kinds: { job: string; count: number }[];
};

/** Everything the overview shows, worked out from the requests themselves. */
export function overview(bookings: Booking[], records: Record<number, JobRecord>, today: string, now = Date.now()): Overview {
  const booked = bookings.filter((b) => b.status === "booked");
  const fee = (b: Booking) => records[b.id]?.fee ?? 0;
  const isPaid = (b: Booking) => Boolean(records[b.id]?.paid);
  const sum = (list: Booking[]) => list.reduce((total, b) => total + fee(b), 0);
  const kinds = new Map<string, number>();
  for (const { data } of bookings) kinds.set(data.job || "Not said", (kinds.get(data.job || "Not said") ?? 0) + 1);
  return {
    waiting: bookings.filter((b) => b.status === "new").sort((a, b) => a.at - b.at),
    upcoming: booked.filter((b) => b.data.date >= today).sort((a, b) => a.data.date.localeCompare(b.data.date)),
    unpaid: booked.filter((b) => b.data.date && b.data.date < today && fee(b) > 0 && !isPaid(b)).sort((a, b) => a.data.date.localeCompare(b.data.date)),
    agreed: sum(booked),
    paid: sum(booked.filter(isPaid)),
    bookedShare: bookings.length ? Math.round((booked.length / bookings.length) * 100) : null,
    recent: bookings.filter((b) => now - b.at < 30 * DAY).length,
    kinds: [...kinds].map(([job, count]) => ({ job, count })).sort((a, b) => b.count - a.count),
  };
}
