import { env } from "../../server/env";
import { COVER, LATEST } from "./find";
import { isEmpty } from "./rules";
import type { Measurements, PublicModel } from "./types";

/**
 * What may be shown outside the studio about these models: no contact details, age or notes.
 * Ids from another workspace and archived models are left out. The rest come back in the order asked for.
 */
export async function publicModels(orgId: string, ids: string[]): Promise<PublicModel[]> {
  const { results } = await env.DB.prepare(
    `SELECT m.id, m.name, ${COVER} AS coverId, s.height, s.chest, s.waist, s.hips, s.inseam, s.shoe, coalesce(s.hair, '') AS hair, coalesce(s.eyes, '') AS eyes
     FROM models m LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id ${LATEST}
     WHERE m.org_id = ? AND m.status <> 'archived' AND m.id IN (SELECT value FROM json_each(?))`,
  ).bind(orgId, JSON.stringify(ids)).all<Measurements & Omit<PublicModel, "measurements">>();
  const found = new Map(results.map(({ id, name, coverId, ...measurements }) => [id, { id, name, coverId, measurements: isEmpty(measurements) ? null : measurements }]));
  return [...new Set(ids)].flatMap((id) => found.get(id) ?? []);
}
