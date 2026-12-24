import type { JobRow, JobStatus } from "../types";
import type { BookingDay } from "./day-times";
import type { SheetTravel } from "./travel-words";

/** What someone fills in about a booking. `notes` stay inside the workspace; `sheet_notes` are printed on the call sheet. */
export type BookingFields = {
  title: string; client_id: string | null; starts_on: string | null; ends_on: string | null;
  location: string; call_time: string; usage_media: string; usage_territory: string; usage_length: string; usage_until: string | null; notes: string; sheet_notes: string;
};
export type ScheduleItem = { day: string; time: string; what: string; place: string };
export type Contact = { name: string; role: string; phone: string; email: string; show_details: boolean };
export type ItemKind = "wardrobe" | "packing";
export type ChecklistItem = { id: string; kind: ItemKind; label: string; done: boolean };
export type HistoryLine = { id: string; who: string | null; action: string; detail: string; created_at: number };
export type ShareLink = { id: string; expires_on: string; created_at: number };
/** `rank` counts from 1 and only means something while the option is live. */
export type OptionDay = { model_id: string; day: string; rank: number; expires_on: string | null; state: "live" | "released" | "expired" };
/** `fee` is only there for people who may see money. `answer` is what the model said on their own page about these dates. */
export type BookedModel = { model_id: string; name: string; fee?: number; answer: "yes" | "no" | null; reply: string | null };
export type Clash = { model_id: string; name: string; job_id: string; title: string; starts_on: string; ends_on: string };

export type Booking = BookingFields & Pick<JobRow, "id" | "status" | "branch_id" | "created_at" | "updated_at"> & {
  client: string | null;
  option_until: string | null;
  models: BookedModel[];
  options: OptionDay[];
  clashes: Clash[];
  /** Days that differ from the booking’s own call time or location. */
  days: BookingDay[];
  schedule: ScheduleItem[];
  contacts: Contact[];
  items: ChecklistItem[];
  shares: ShareLink[];
  history: HistoryLine[];
};
/** One line in a list, on the board or in the calendar. `fees` is the total, only for people who may see money. */
export type BookingLine = Pick<JobRow, "id" | "title" | "status" | "starts_on" | "ends_on"> & { client: string | null; location: string; call_time: string; models: string | null; expired: boolean; fees?: number };
export type Filters = { q: string; status: JobStatus | ""; client: string; model: string; branch: string; from: string; to: string; page: number };

/** Everything on a call sheet. Fees and private notes are never read for it. */
export type Sheet = Pick<JobRow, "id" | "title" | "status" | "starts_on" | "ends_on" | "updated_at"> & Pick<BookingFields, "location" | "call_time" | "usage_media" | "usage_territory" | "usage_length" | "sheet_notes"> & {
  org: string;
  client: string | null;
  models: string[];
  /** Days that differ from the booking’s own call time or location. */
  days: BookingDay[];
  schedule: ScheduleItem[];
  travel: SheetTravel[];
  contacts: Omit<Contact, "show_details">[];
  items: Pick<ChecklistItem, "kind" | "label">[];
};
