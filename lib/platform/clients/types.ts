import type { ClientRow } from "../types";

export const clientTypes = { brand: "Brand", magazine: "Magazine", photographer: "Photographer", production: "Production company", casting: "Casting director", other: "Other" } as const;
export type ClientType = keyof typeof clientTypes;
export const typeKeys = Object.keys(clientTypes) as ClientType[];

export const logKinds = { call: "Call", email: "Email", meeting: "Meeting" } as const;
export type LogKind = keyof typeof logKinds;
export const kindKeys = Object.keys(logKinds) as LogKind[];

export type Details = { type: ClientType; website: string; phone: string; source: string; notes: string };
/** `into_id` is set once the client has been merged into another. */
export type Client = ClientRow & Details & { into_id: string | null };
/** Only for people with the money permission. */
export type Billing = { address: string; tax_number: string; terms_days: number | null };
export type Contact = { id: string; name: string; role: string; email: string; phone: string; main: 0 | 1 };
export type LogEntry = { id: string; kind: LogKind; day: string; summary: string; by: string | null };
export type Task = { id: string; client_id: string; client: string; title: string; due_on: string; assignee_id: string | null; assignee: string | null; done_at: number | null };
export type Person = { id: string; name: string };
