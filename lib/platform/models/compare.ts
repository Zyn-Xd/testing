import { env } from "../../server/env";
import type { Member } from "../types";
import { COVER, LATEST } from "./find";
import { measurementFacts } from "./facts";
import { adultIfBornBy, todayIn } from "./rules";
import type { Measurements } from "./types";

export const MOST_COMPARED = 4;
type Row = Measurements & { id: string; name: string; cover: string | null; city: string; languages: string; minor: number; takenOn: string | null; skills: string; booked: number };
export type Compared = { id: string; name: string; cover: string | null; minor: boolean; takenOn: string | null; facts: Record<string, string> };

/** Up to four models beside each other, in the order they were asked for, with the names of every fact at least one of them has. */
export async function compareModels({ org }: Member, ids: string[]) {
  const wanted = [...new Set(ids)].slice(0, MOST_COMPARED);
  const today = todayIn(org.timezone);
  const { results } = await env.DB.prepare(
    `SELECT m.id, m.name, ${COVER} AS cover, coalesce(d.city, '') AS city, coalesce(d.languages, '') AS languages, coalesce(d.born_on > ?3, 0) AS minor, s.taken_on AS takenOn,
      s.height, s.chest, s.waist, s.hips, s.inseam, s.shoe, coalesce(s.hair, '') AS hair, coalesce(s.eyes, '') AS eyes,
      coalesce((SELECT group_concat(label, ', ') FROM (SELECT label FROM model_labels l WHERE l.model_id = m.id AND l.org_id = m.org_id AND l.kind = 'skill' ORDER BY label)), '') AS skills,
      (SELECT count(*) FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id WHERE jm.model_id = m.id AND jm.org_id = m.org_id AND j.status IN ('confirmed', 'done')) AS booked
     FROM models m LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id ${LATEST} WHERE m.org_id = ?1 AND m.id IN (SELECT value FROM json_each(?2))`,
  ).bind(org.id, JSON.stringify(wanted), adultIfBornBy(today)).all<Row>();
  const models = wanted.flatMap((id): Compared[] => {
    const row = results.find((r) => r.id === id);
    if (!row) return [];
    const extra = [["City", row.city], ["Languages", row.languages], ["Skills", row.skills], ["Bookings with you", String(row.booked)]].filter(([, value]) => value);
    return [{ id, name: row.name, cover: row.cover, minor: row.minor === 1, takenOn: row.takenOn, facts: Object.fromEntries([...measurementFacts(row), ...extra]) }];
  });
  const order = ["Height", "Chest or bust", "Waist", "Hips", "Inseam", "Shoe (EU)", "Hair", "Eyes", "City", "Languages", "Skills", "Bookings with you"];
  return { models, rows: order.filter((name) => models.some((m) => m.facts[name])) };
}
