export type Lang = "en" | "fr";
/** Text in both languages. When French is empty, French visitors see the English. */
export type Both = { en: string; fr: string };

export type JobType = "Editorial" | "Commercial" | "Runway" | "E-commerce" | "Something else";

export type Shoot = {
  year: string;
  title: Both;
  short: Both;
  story: Both;
  type: JobType;
  place: string;
  looks: string;
  photos: string[];
};

export type Question = { q: Both; a: Both };

export type Content = {
  name: string;
  city: string;
  instagram: string;
  intro: Both;
  about: Both;
  languages: Both;
  jobs: Shoot[];
  faq: Question[];
};

export type SizeName = "Height" | "Chest" | "Waist" | "Hips" | "Inseam";
export type FactName = "Age" | "Clothing size" | "Shoe size" | "Eyes" | "Hair" | "Tattoos" | "Piercings";
/** Sizes are in centimetres. */
export type Stats = Record<SizeName, number> & Record<FactName, string>;

export type SiteData = {
  content: Content;
  stats: Stats;
  email: string;
  /** Taken days, as YYYY-MM-DD. */
  days: string[];
  /** Photos that replace a sample, with the version used in their address. */
  photos: Record<string, number>;
};

export type BookingStatus = "new" | "replied" | "booked" | "declined";

export type BookingRequest = {
  job: string;
  uses: string;
  date: string;
  place: string;
  length: string;
  budget: string;
  name: string;
  company: string;
  email: string;
  message: string;
  pictures: string;
  lang: Lang;
};

export type Booking = { id: number; at: number; status: BookingStatus; data: BookingRequest };
/** Private notes about one job. The fee is in whole pounds; 0 means none agreed yet. */
export type JobRecord = { fee: number; paid: boolean; call: string; notes: string; todo: { text: string; done: boolean }[] };
export const emptyRecord: JobRecord = { fee: 0, paid: false, call: "", notes: "", todo: [] };
/** `records` is keyed by booking id. */
export type AdminData = SiteData & { bookings: Booking[]; records: Record<number, JobRecord> };
