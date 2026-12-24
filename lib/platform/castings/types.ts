import type { Measurements, Photo } from "../models/types";

export type CastingStatus = "draft" | "open" | "closed";
export type Stage = "suggested" | "sent" | "shortlisted" | "callback" | "chosen" | "passed";
export type Answer = "yes" | "maybe" | "no";
export type Named = { id: string; name: string };

export type Role = { id: string; name: string; wanted: number; needs: string };
export type Brief = { title: string; client_id: string | null; brief: string; location: string; shoot_from: string | null; shoot_to: string | null; deadline: string | null };
export type Casting = Brief & { id: string; status: CastingStatus; client_name: string | null; job_id: string | null; job_title: string | null };
export type CastingLine = { id: string; title: string; status: CastingStatus; client_name: string | null; shoot_from: string | null; shoot_to: string | null; deadline: string | null; people: number; chosen: number; wanted: number };
export type Person = { id: string; role_id: string; model_id: string; name: string; stage: Stage; invited_at: number | null; answer: "yes" | "no" | null; reply: string | null; scores: Score[] };
/** What one person in the team thinks, from 1 to 5. */
export type Score = { user_id: string; name: string; score: number };
export type Note = { id: string; person_name: string | null; user_id: string | null; author: string | null; body: string; created_at: number };
export type Slot = { id: string; person_id: string | null; person_name: string | null; day: string; starts: number; ends: number; place: string };
export type CastingDetail = { casting: Casting; roles: Role[]; people: Person[]; notes: Note[]; slots: Slot[]; packages: { id: string; title: string }[] };

export type PackageItem = { model_id: string; name: string; note: string };
export type PackageRow = { shown_at: number | null; accounts: number; id: string; title: string; intro: string; client_id: string | null; client_name: string | null; casting_id: string | null; casting_title: string | null };
export type PackageLine = { id: string; title: string; client_name: string | null; models: number; live_links: number; answered: number };
export type PackageLink = { id: string; name: string; opens: number; expires_at: number; cancelled_at: number | null; created_at: number; account: 0 | 1 };
export type PackageAnswer = { link_id: string; model_id: string; answer: Answer | null; comment: string };
export type PackageDetail = { pack: PackageRow; items: PackageItem[]; links: PackageLink[]; answers: PackageAnswer[] };

/** What a client may see about a model. */
export type PublicModel = { id: string; name: string; photos: Photo[]; measurements: Measurements | null };
export type SharedPackage = { title: string; intro: string; org: string; ends: string; models: (PublicModel & { note: string; answer: Answer | null; comment: string })[] };
