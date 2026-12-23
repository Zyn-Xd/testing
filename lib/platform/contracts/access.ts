import { Refuse } from "../../server/http";
import { can } from "../permissions";
import type { Member } from "../types";

/** 1 when this person may see contracts that contain fees. Every query on contracts and templates binds it. */
export const feesOk = (member: Member) => (can(member.role, "money") ? 1 : 0);
export function needFees(member: Member, message = "Only people who can see fees can do that.") {
  if (!feesOk(member)) throw new Refuse(403, message);
}
/** The history is open to the whole workspace, so it doesn't name contracts that contain fees. */
export const historyName = (title: string, fees: boolean) => (fees ? "A contract with fees" : title);
/** Text for LIKE, with its own wildcards made ordinary. */
export const likeText = (search: string) => `%${search.replace(/[\\%_]/g, "\\$&")}%`;
/** Reads ?page= from an address. */
export const pageNumber = (value: unknown) => (typeof value === "string" && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1);

export const filters = ["all", "draft", "sent", "late", "completed", "declined", "cancelled"] as const;
export type Search = { status: (typeof filters)[number]; search: string; client: string; model: string; job: string; page: number };
/** Reads a list's address. Anything odd is treated as not being there, so an old link still opens a list. */
export function readSearch(query: Record<string, string | string[] | undefined>): Search {
  const one = (name: string) => { const value = query[name]; return typeof value === "string" ? value.trim().slice(0, 100) : ""; };
  return { status: filters.find((f) => f === query.status) ?? "all", search: one("q"), client: one("client"), model: one("model"), job: one("job"), page: pageNumber(query.page) };
}
