import type { Booking, JobRecord } from "../types";

const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
const compact = (day: string) => day.replaceAll("-", "");
const nextDay = (day: string) => new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);

/** Calendar files allow 75 bytes on a line. Longer ones continue after a space. */
export function fold(line: string) {
  const bytes = new TextEncoder();
  const parts: string[] = [];
  let part = "";
  let size = 0;
  for (const char of line) {
    const length = bytes.encode(char).length;
    if (size + length > 75) {
      parts.push(part);
      part = " ";
      size = 1;
    }
    part += char;
    size += length;
  }
  return [...parts, part].join("\r\n");
}

/** Booked jobs as all-day events. Importing the file again updates them instead of adding copies. */
export function jobsCalendar(bookings: Booking[], records: Record<number, JobRecord>, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const events = bookings
    .filter((b) => b.status === "booked" && b.data.date)
    .flatMap(({ id, at, data }) => {
      const record = records[id];
      const about = [record?.call && `Call time: ${record.call}`, data.length && `Length: ${data.length}`, `Client: ${data.name}, ${data.email}`, data.message, record?.notes].filter(Boolean).join("\n");
      return [
        "BEGIN:VEVENT",
        `UID:booking-${id}-${at}@model-site`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${compact(data.date)}`,
        `DTEND;VALUE=DATE:${compact(nextDay(data.date))}`,
        `SUMMARY:${escape(`${data.job || "Job"}: ${data.company || data.name}`)}`,
        ...(data.place ? [`LOCATION:${escape(data.place)}`] : []),
        `DESCRIPTION:${escape(about)}`,
        "END:VEVENT",
      ];
    });
  return `${["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Model site//Jobs//EN", ...events, "END:VCALENDAR"].map(fold).join("\r\n")}\r\n`;
}
