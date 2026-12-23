import { getCore } from "./core";
import type { Member } from "./types";

/* Files, comments and tasks can each belong to a model, a client or a booking. */

export const abouts = ["model", "client", "job"] as const;
export type About = (typeof abouts)[number];
export const columnFor: Record<About, "model_id" | "client_id" | "job_id"> = { model: "model_id", client: "client_id", job: "job_id" };
const folders: Record<About, string> = { model: "models", client: "clients", job: "bookings" };

/** Checks that the record is in this workspace, and says what it is called and where its page is. */
export async function aboutRecord(member: Member, about: About, id: unknown) {
  const row = about === "job" ? await getCore("jobs", member.org.id, id) : await getCore(about === "model" ? "models" : "clients", member.org.id, id);
  return { id: row.id, name: "title" in row ? row.title : row.name, column: columnFor[about], path: `${folders[about]}/${row.id}` };
}
