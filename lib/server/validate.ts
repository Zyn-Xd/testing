import { isDay, todayInLondon } from "../format";
import { jobTypes, slotKeys } from "../photos";
import type { BookingRequest, BookingStatus, Both, Content, FactName, JobRecord, JobType, SizeName, Stats } from "../types";
import { Refuse } from "./http";

type Input = Record<string, unknown>;
const object = (value: unknown): Input => (value && typeof value === "object" ? (value as Input) : {});
const isEmail = (text: string) => /^[^\s@<>&"']+@[^\s@<>&"']+\.[^\s@<>&"']+$/.test(text);

const sizeNames: SizeName[] = ["Height", "Chest", "Waist", "Hips", "Inseam"];
const factNames: FactName[] = ["Age", "Clothing size", "Shoe size", "Eyes", "Hair", "Tattoos", "Piercings"];
const statuses: BookingStatus[] = ["new", "replied", "booked", "declined"];

function line(value: unknown, what: string, max: number, required = true) {
  const text = typeof value === "string" ? value.trim() : "";
  if (required && !text) throw new Refuse(400, `${what} is empty.`);
  if (text.length > max) throw new Refuse(400, `${what} is too long. Keep it under ${max} characters.`);
  return text;
}
const both = (value: unknown, what: string, max: number): Both => ({
  en: line(object(value).en, what, max),
  fr: line(object(value).fr, `${what} in French`, max, false),
});
function list(value: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new Refuse(400, `You can have up to ${max} ${what}.`);
  return value;
}

export function checkBooking(input: Input): BookingRequest {
  const text = (key: string, max: number) => {
    const value = input[key] ?? "";
    if (typeof value !== "string") throw new Refuse(400, "The request could not be read.");
    return value.trim().slice(0, max);
  };
  const booking: BookingRequest = {
    job: text("job", 60),
    uses: text("uses", 200),
    date: text("date", 10),
    place: text("place", 120),
    length: text("length", 40),
    budget: text("budget", 40),
    name: text("name", 100),
    company: text("company", 120),
    email: text("email", 200),
    message: text("message", 4000),
    pictures: text("pictures", 600),
    lang: input.lang === "fr" ? "fr" : "en",
  };
  if (!booking.name || !booking.message) throw new Refuse(400, "Add your name and a line about the job.");
  if (!isEmail(booking.email)) throw new Refuse(400, "Add an email address I can reply to.");
  if (booking.date && (!isDay(booking.date) || booking.date < todayInLondon())) throw new Refuse(400, "Choose a date that hasn’t passed.");
  return booking;
}

export function checkStatus(value: unknown): BookingStatus {
  const status = statuses.find((s) => s === value);
  if (!status) throw new Refuse(400, "That status doesn’t exist.");
  return status;
}

export function checkRecord(input: Input): JobRecord {
  const fee = Number(input.fee ?? 0);
  if (!(fee >= 0 && fee <= 1_000_000)) throw new Refuse(400, "The fee should be between £0 and £1,000,000.");
  const call = line(input.call, "The call time", 5, false);
  if (call && !/^([01]\d|2[0-3]):[0-5]\d$/.test(call)) throw new Refuse(400, "The call time should look like 08:30.");
  return {
    fee: Math.round(fee),
    paid: input.paid === true,
    call,
    notes: line(input.notes, "The note", 4000, false),
    todo: list(input.todo, "tasks", 30).map((value) => ({ text: line(object(value).text, "The task", 200), done: object(value).done === true })),
  };
}

export function checkDetails(input: Input): { stats: Stats; email: string } {
  const given = object(input.stats);
  const stats: Partial<Record<SizeName | FactName, number | string>> = {};
  for (const name of sizeNames) {
    const size = Number(given[name]);
    if (!(size >= 20 && size <= 250)) throw new Refuse(400, `${name} should be between 20 and 250 cm.`);
    stats[name] = Math.round(size * 2) / 2;
  }
  for (const name of factNames) stats[name] = line(given[name], name, 40);
  const email = line(input.email, "The email address", 200, false);
  if (email && !isEmail(email)) throw new Refuse(400, "Check the email address.");
  return { stats: stats as Stats, email };
}

export function checkContent(input: Input): Content {
  const isType = (value: unknown): value is JobType => jobTypes.some((j) => j.type === value);
  return {
    name: line(input.name, "Your name", 40),
    city: line(input.city, "Your city", 40),
    instagram: line(input.instagram, "Instagram", 40, false),
    intro: both(input.intro, "The opening line", 200),
    about: both(input.about, "About me", 1200),
    languages: both(input.languages, "Languages", 120),
    jobs: list(input.jobs, "shoots", 20).map((value, i) => {
      const shoot = object(value);
      const name = (part: string) => `Shoot ${i + 1}: ${part}`;
      return {
        year: line(shoot.year, name("the year"), 12),
        title: both(shoot.title, name("the title"), 80),
        short: both(shoot.short, name("the short line"), 120),
        story: both(shoot.story, name("the story"), 2000),
        type: isType(shoot.type) ? shoot.type : "Something else",
        place: line(shoot.place, name("the place"), 60, false),
        looks: line(shoot.looks, name("the number of looks"), 12, false),
        photos: [...new Set(list(shoot.photos, "photos in a shoot", slotKeys.length))].filter((p): p is string => slotKeys.includes(p as string)),
      };
    }),
    faq: list(input.faq, "questions", 12).map((value, i) => ({
      q: both(object(value).q, `Question ${i + 1}`, 120),
      a: both(object(value).a, `Answer ${i + 1}`, 600),
    })),
  };
}
