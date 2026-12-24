import { fold } from "../../admin/calendar.ts";
import { escape } from "../bookings/calendar.ts";
import { addDays } from "../bookings/days.ts";
import { type Entry, entryNames } from "./agenda.ts";

const compact = (text: string) => text.replace(/[-:]/g, "");
/** Things with a time that start and end the same day. A job's call time isn't when it is, so jobs take the day. */
const timed = ({ kind, from, to, time }: Entry) => ["casting", "appointment", "test"].includes(kind) && from === to && /^\d\d:\d\d$/.test(time);

/** A diary as a calendar file. Times have no zone, so every phone shows them as the agency wrote them. Days off are left out: the model knows those. */
export function diaryFile(entries: Entry[], name: string, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const events = entries.filter((entry) => entry.kind !== "unavailable").flatMap((entry) => [
    "BEGIN:VEVENT",
    `UID:${entry.at}@model-site`,
    `DTSTAMP:${stamp}`,
    ...(timed(entry)
      ? [`DTSTART:${compact(entry.from)}T${compact(entry.time)}00`, "DURATION:PT1H"]
      : [`DTSTART;VALUE=DATE:${compact(entry.from)}`, `DTEND;VALUE=DATE:${compact(addDays(entry.to, 1))}`]), // The end is the morning after.
    `SUMMARY:${escape(entry.kind === "job" ? entry.title : `${entryNames[entry.kind]}: ${entry.title}`)}`,
    `STATUS:${entry.kind === "option" ? "TENTATIVE" : "CONFIRMED"}`,
    ...(entry.place ? [`LOCATION:${escape(entry.place)}`] : []),
    ...(entry.time && !timed(entry) ? [`DESCRIPTION:${escape(`Call time: ${entry.time}`)}`] : []),
    "END:VEVENT",
  ]);
  return `${["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Model site//Diary//EN", `X-WR-CALNAME:${escape(name)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H", ...events, "END:VCALENDAR"].map(fold).join("\r\n")}\r\n`;
}
