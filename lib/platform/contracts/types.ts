import type { Values } from "./format";

export const statuses = ["draft", "sent", "completed", "declined", "cancelled"] as const;
export type Status = (typeof statuses)[number];
export type SignerStatus = "waiting" | "signed" | "declined";
export type Signer = { id: string; name: string; email: string; part: string; status: SignerStatus; openedAt: number | null; answeredAt: number | null; signedName: string | null; reason: string | null; hasLink: boolean };
export type Named = { id: string; name: string } | null;
export type ContractDocument = {
  id: string; title: string; status: Status; body: string; values: Values; fees: boolean; inOrder: boolean; signBy: string | null; endsOn: string | null; revision: string;
  client: Named; model: Named; job: Named; template: { id: string; name: string; version: number; starter: boolean } | null; copiedFrom: string | null;
  frozen: string | null; fingerprint: string | null; createdAt: number; sentAt: number | null; completedAt: number | null; signers: Signer[];
};
export type DocumentLine = { id: string; title: string; status: Status; fees: boolean; client: string | null; model: string | null; signBy: string | null; endsOn: string | null; signed: number; signers: number; updatedAt: number };
export type EventKind = "created" | "copied" | "sent" | "opened" | "signed" | "declined" | "completed" | "cancelled" | "extended" | "new_link" | "link_off";
export type ContractEvent = { id: number; kind: EventKind; who: string; detail: string; at: number };
export type TemplateLine = { id: string; name: string; starter: boolean; fees: boolean; archived: boolean; version: number; updatedAt: number };
export type Template = TemplateLine & { body: string };
export type TemplateVersion = { version: number; note: string; madeBy: string; createdAt: number };
/** A link made just now. It is shown once, because only its hash is kept. */
export type SignerLink = { id: string; name: string; path: string };

export const MOST_TEXT = 50_000;
export const MOST_SIGNERS = 10;
export const MOST_BLANKS = 80;
export const PAGE = 25;
/** Room for the longest text and all its blanks in one request. */
export const MOST_JSON = 120_000;

export const statusNames: Record<Status, string> = { draft: "Draft", sent: "Waiting for signatures", completed: "Signed by everyone", declined: "Declined", cancelled: "Cancelled" };
