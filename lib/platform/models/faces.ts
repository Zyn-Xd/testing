import { photoSrc } from "@/components/studio/models/badges";
import { env } from "../../server/env";
import type { Org } from "../types";
import { COVER } from "./find";

/** Someone beside their cover photo. `src` is null when they have no photo. */
export type Shown = { id: string; name: string; src: string | null };
/** Cover photos by model id. Models without a photo are left out. */
export type Faces = Record<string, string>;

type Workspace = Pick<Org, "id" | "handle">;
type Row = { id: string; name: string; coverId: string | null };
const JOIN = "LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id";
const srcOf = (org: Workspace, row: Row) => (row.coverId ? photoSrc(org.handle, row.id, row.coverId) : null);

/** Staff only: these can be digitals, and of people under 18. */
export async function facesOf(org: Workspace, ids: string[]): Promise<Faces> {
  if (!ids.length) return {};
  const { results } = await env.DB.prepare(`SELECT m.id, m.name, ${COVER} AS coverId FROM models m ${JOIN} WHERE m.org_id = ? AND m.id IN (SELECT value FROM json_each(?))`)
    .bind(org.id, JSON.stringify(ids)).all<Row>();
  return Object.fromEntries(results.flatMap((row) => (row.coverId ? [[row.id, srcOf(org, row)!]] : [])));
}

/** Who is on each of these bookings, by booking id. */
export async function peopleOn(org: Workspace, jobs: string[]): Promise<Record<string, Shown[]>> {
  const people: Record<string, Shown[]> = {};
  if (!jobs.length) return people;
  const { results } = await env.DB.prepare(
    `SELECT jm.job_id AS job, m.id, m.name, ${COVER} AS coverId FROM job_models jm JOIN models m ON m.id = jm.model_id AND m.org_id = jm.org_id ${JOIN}
     WHERE jm.org_id = ? AND jm.job_id IN (SELECT value FROM json_each(?)) ORDER BY m.name COLLATE NOCASE, m.id`,
  ).bind(org.id, JSON.stringify(jobs)).all<Row & { job: string }>();
  for (const row of results) (people[row.job] ??= []).push({ id: row.id, name: row.name, src: srcOf(org, row) });
  return people;
}
