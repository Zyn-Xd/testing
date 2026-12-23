import { env } from "../../server/env";
import { LATEST } from "./find";
import { adultIfBornBy, isEmpty, todayIn } from "./rules";
import type { Measurements, Photo, PublicModel } from "./types";

type Row = Measurements & { id: string; name: string; bornOn: string | null; timezone: string; photos: string };

/**
 * What may be shown outside the studio about these models: no contact details, age or notes.
 * Under-18s never have measurements or digitals here. That relies on the date of birth on their profile.
 * Ids from another workspace and archived models are left out. The rest come back in the order asked for, each with the cover photo first.
 */
export async function publicModels(orgId: string, ids: string[]): Promise<PublicModel[]> {
  const { results } = await env.DB.prepare(
    `SELECT m.id, m.name, d.born_on AS bornOn, o.timezone, s.height, s.chest, s.waist, s.hips, s.inseam, s.shoe, coalesce(s.hair, '') AS hair, coalesce(s.eyes, '') AS eyes,
     (SELECT json_group_array(json_object('id', id, 'book', book, 'onCard', on_card)) FROM (SELECT p.id, p.book, p.on_card, coalesce(p.id = d.cover_id, 0) AS first FROM model_photos p WHERE p.model_id = m.id AND p.org_id = m.org_id ORDER BY first DESC, p.book = 'digitals', p.position)) AS photos
     FROM models m JOIN orgs o ON o.id = m.org_id LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id ${LATEST}
     WHERE m.org_id = ? AND m.status <> 'archived' AND m.id IN (SELECT value FROM json_each(?))`,
  ).bind(orgId, JSON.stringify(ids)).all<Row>();
  const found = new Map(
    results.map(({ id, name, bornOn, timezone, photos, ...measurements }) => {
      const minor = bornOn !== null && bornOn > adultIfBornBy(todayIn(timezone));
      const all = JSON.parse(photos) as Photo[];
      return [id, { id, name, minor, photos: minor ? all.filter((p) => p.book === "portfolio") : all, measurements: minor || isEmpty(measurements) ? null : measurements }];
    }),
  );
  return [...new Set(ids)].flatMap((id) => found.get(id) ?? []);
}
