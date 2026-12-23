import type { Booking, JobRecord } from "../types";

/** Quotes a cell. Text that a spreadsheet would run as a formula gets a leading apostrophe, because clients write these. */
export function cell(value: string | number) {
  if (typeof value === "number") return String(value);
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

const columns: [string, (booking: Booking, record?: JobRecord) => string | number][] = [
  ["Received", (b) => new Date(b.at).toISOString().slice(0, 10)],
  ["Status", (b) => b.status],
  ["Name", (b) => b.data.name],
  ["Company", (b) => b.data.company],
  ["Email", (b) => b.data.email],
  ["Job", (b) => b.data.job],
  ["Date", (b) => b.data.date],
  ["Place", (b) => b.data.place],
  ["Length", (b) => b.data.length],
  ["Their budget", (b) => b.data.budget],
  ["Used in", (b) => b.data.uses],
  ["Agreed fee (GBP)", (_, r) => r?.fee || ""],
  ["Paid", (_, r) => (r?.fee ? (r.paid ? "yes" : "no") : "")],
  ["Pictures", (b) => b.data.pictures],
  ["Message", (b) => b.data.message],
  ["Private notes", (_, r) => r?.notes ?? ""],
];

/** Starts with a byte order mark, so Excel reads accents correctly. */
export const bookingsCsv = (bookings: Booking[], records: Record<number, JobRecord>) =>
  `\ufeff${[columns.map(([name]) => cell(name)), ...bookings.map((b) => columns.map(([, read]) => cell(read(b, records[b.id]))))].map((row) => row.join(",")).join("\r\n")}\r\n`;
