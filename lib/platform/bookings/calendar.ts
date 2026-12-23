import { fold } from "../../admin/calendar.ts";
import type { JobStatus } from "../types";
import { addDays } from "./days.ts";

export type CalendarEntry = { id: string; title: string; status: JobStatus; starts_on: string | null; ends_on: string | null; client: string | null; location: string; call_time: string; models: string };

const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
const compact = (day: string) => day.replaceAll("-", "");
const states: Record<JobStatus, string> = { enquiry: "TENTATIVE", option: "TENTATIVE", confirmed: "CONFIRMED", done: "CONFIRMED", cancelled: "CANCELLED" };

/**
 * Bookings as all-day events, without fees or private notes. Importing the file again updates them instead of adding copies.
 * A calendar that is followed by link also has a name, and asks to be read again every hour.
 */
export function bookingsCalendar(entries: CalendarEntry[], now = new Date(), name = "") {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const events = entries.flatMap((entry) => {
    if (!entry.starts_on) return [];
    const about = [entry.call_time && `Call time: ${entry.call_time}`, entry.client && `Client: ${entry.client}`, entry.models && `Models: ${entry.models}`].filter(Boolean).join("\n");
    return [
      "BEGIN:VEVENT",
      `UID:booking-${entry.id}@model-site`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(entry.starts_on)}`,
      `DTEND;VALUE=DATE:${compact(addDays(entry.ends_on ?? entry.starts_on, 1))}`, // The end is the morning after.
      `SUMMARY:${escape(entry.status === "option" ? `Option: ${entry.title}` : entry.title)}`,
      `STATUS:${states[entry.status]}`,
      ...(entry.location ? [`LOCATION:${escape(entry.location)}`] : []),
      ...(about ? [`DESCRIPTION:${escape(about)}`] : []),
      "END:VEVENT",
    ];
  });
  return `${["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Model site//Bookings//EN", ...(name ? [`X-WR-CALNAME:${escape(name)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"] : []), ...events, "END:VCALENDAR"].map(fold).join("\r\n")}\r\n`;
}
export const calendarFile = (text: string, name: string) =>
  new Response(text, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${name}.ics"`, "cache-control": "no-store" } });
