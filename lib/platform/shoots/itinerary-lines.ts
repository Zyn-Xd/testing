import { fold } from "../../admin/calendar.ts";
import { escape } from "../bookings/calendar.ts";
import { type BookingDay, dayLines, onDay } from "../bookings/day-times.ts";
import { addDays, daysBetween } from "../bookings/days.ts";
import { type Travel, travelNames, travelPlaces, travelTimes } from "../bookings/travel-words.ts";

/* One job for one model, in the order it happens, on paper and as a calendar file. No database. */

export type Trip = Omit<Travel, "model_id">;
export type Plan = { day: string; time: string; what: string; place: string };
export type Outline = { id: string; title: string; starts_on: string; ends_on: string; call_time: string; location: string; schedule: Plan[]; travel: Trip[]; days?: BookingDay[] };

export type Step = { time: string; what: string; detail: string; reference: string };
/** `shoot` is which day of the job it is, counted from 1, or null for a day of travelling. */
export type ItineraryDay = { day: string; shoot: number | null; steps: Step[] };

export function itineraryDays({ starts_on, ends_on, call_time, location, schedule, travel, days = [] }: Outline): ItineraryDay[] {
  // Every day that says something of its own, and the first day, which is the one the booking’s call time is for.
  const calls = [...new Set([starts_on, ...days.map(({ day }) => day)])].map((day) => ({ day, ...onDay({ call_time, location }, days, day) }));
  const steps: (Step & { day: string })[] = [
    ...calls.flatMap(({ day, call_time: time, location: detail }) => (time || day !== starts_on ? [{ day, time, what: time ? "Call time" : "Another place", detail, reference: "" }] : [])),
    ...schedule.map(({ day, time, what, place }) => ({ day, time, what, detail: place, reference: "" })),
    ...travel.flatMap((trip) => {
      const stay = trip.kind === "stay";
      const later = trip.ends_on !== null && trip.ends_on > trip.starts_on;
      const name = `${travelNames[trip.kind]}: ${trip.what}`;
      const places = travelPlaces(trip);
      return [
        { day: trip.starts_on, time: trip.starts_at, what: name, detail: [places, !later && trip.ends_at && `${stay ? "until" : "gets in"} ${trip.ends_at}`].filter(Boolean).join(", "), reference: trip.reference },
        ...(later ? [{ day: trip.ends_on!, time: trip.ends_at, what: `${stay ? "Leave" : "Gets in"}: ${trip.what}`, detail: stay ? places : trip.place_to, reference: "" }] : []),
      ];
    }),
  ];
  const work = Array.from({ length: daysBetween(starts_on, ends_on) + 1 }, (_, i) => addDays(starts_on, i));
  // Every day of the job is there, even one with nothing planned yet.
  const all = [...new Set([...work, ...steps.map(({ day }) => day)])].sort();
  return all.map((day) => ({
    day, shoot: work.includes(day) ? work.indexOf(day) + 1 : null,
    steps: steps.filter((step) => step.day === day).sort((a, b) => a.time.localeCompare(b.time)).map(({ day: _, ...step }) => step),
  }));
}

const compact = (text: string) => text.replace(/[-:]/g, "");
/**
 * The job and its journeys for a phone's calendar. Times have no zone, so every phone shows them as they're written, which is how tickets give them.
 * The ids stay the same when the file is opened again, so things move instead of doubling.
 */
export function itineraryCalendar({ id, title, starts_on, ends_on, call_time, location, travel, days: differ = [] }: Outline, name: string, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const event = (uid: string, when: string[], summary: string, place: string, about: string[]) => [
    "BEGIN:VEVENT", `UID:${uid}@model-site`, `DTSTAMP:${stamp}`, ...when, `SUMMARY:${escape(summary)}`, "STATUS:CONFIRMED",
    ...(place ? [`LOCATION:${escape(place)}`] : []), ...(about.length ? [`DESCRIPTION:${escape(about.join("\n"))}`] : []), "END:VEVENT",
  ];
  const days = (from: string, to: string) => [`DTSTART;VALUE=DATE:${compact(from)}`, `DTEND;VALUE=DATE:${compact(addDays(to, 1))}`]; // The end is the morning after.
  const journeys = travel.flatMap((trip, i) => {
    const last = trip.ends_on ?? trip.starts_on;
    const at = (day: string, time: string) => `${compact(day)}T${compact(time)}00`;
    // Landing earlier by the clock than it left, because of the time zones, would be an end before the start.
    const end = trip.ends_at && `${last}${trip.ends_at}` > `${trip.starts_on}${trip.starts_at}` ? [`DTEND:${at(last, trip.ends_at)}`] : [];
    const when = trip.kind === "stay" || !trip.starts_at ? days(trip.starts_on, last) : [`DTSTART:${at(trip.starts_on, trip.starts_at)}`, ...end];
    return event(`travel-${id}-${i}`, when, `${travelNames[trip.kind]}: ${trip.what}`, trip.place_from, [travelTimes(trip), travelPlaces(trip), trip.reference && `Reference ${trip.reference}`].filter(Boolean));
  });
  const job = event(`job-${id}`, days(starts_on, ends_on), title, location, [...(call_time ? [`Call time: ${call_time}`] : []), ...dayLines(differ)]);
  return `${["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Model site//Itinerary//EN", `X-WR-CALNAME:${escape(name)}`, ...job, ...journeys, "END:VCALENDAR"].map(fold).join("\r\n")}\r\n`;
}
