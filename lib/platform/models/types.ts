import type { ModelStatus } from "../types";

export type Sizes = { height: number | null; chest: number | null; waist: number | null; hips: number | null; inseam: number | null; shoe: number | null };
export type Measurements = Sizes & { hair: string; eyes: string };
export type DatedMeasurements = Measurements & { takenOn: string };
export type Book = "portfolio" | "digitals";
/** `onCard` is 1 for a photo someone picked for the comp card. */
export type Photo = { id: string; book: Book; onCard?: 0 | 1 };
export type DateKind = "unavailable" | "travel";
/** The note is the reason or the place. A reason is null for people who can't change records. */
export type ModelDate = { id: string; kind: DateKind; startsOn: string; endsOn: string; note: string | null };

/** What is saved from the model form. */
export type Details = { name: string; email: string; phone: string; pronouns: string; bornOn: string | null; city: string; languages: string; notes: string; tags: string[]; skills: string[] };
/** Only for people with the write permission. */
export type PrivateDetails = Pick<Details, "email" | "phone" | "bornOn" | "notes">;

export type ListedModel = { id: string; name: string; status: ModelStatus; city: string; minor: boolean; coverId: string | null; height: number | null; tags: string[]; travel: string | null };
export type Profile = {
  id: string;
  name: string;
  status: ModelStatus;
  minor: boolean;
  coverId: string | null;
  branchId: string | null;
  pronouns: string;
  city: string;
  languages: string;
  tags: string[];
  skills: string[];
  private: PrivateDetails | null;
  measurements: DatedMeasurements[];
  photos: Photo[];
  dates: ModelDate[];
  bookings: { id: string; title: string; startsOn: string; endsOn: string }[];
};
/** Safe to show outside the studio. */
export type PublicModel = { id: string; name: string; minor: boolean; photos: Photo[]; measurements: Measurements | null };
