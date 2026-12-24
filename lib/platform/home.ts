import { env } from "../server/env";
import { columnOn } from "./bookings/day-times";
import type { Answer } from "./castings/types";
import { facesOf, peopleOn, type Shown } from "./models/faces";
import type { Member } from "./types";

export type HomeJob = { id: string; title: string; starts_on: string; ends_on: string | null; client: string | null; location: string; call_time: string; people: Shown[] };
export type HomeAnswer = { link_id: string; package_id: string; package: string; link: string; answer: Answer | null; comment: string; updated_at: number; model: Shown };

const JOBS = 12;
const ANSWERS = 5;

/** What's happening on the studio's front page: confirmed work from today on, and what clients said last. No fees are read. */
export async function homeNews({ org }: Member, today: string): Promise<{ jobs: HomeJob[]; answers: HomeAnswer[] }> {
  const [jobs, answers] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(
      `SELECT j.id, j.title, j.starts_on, j.ends_on, c.name AS client, ${columnOn("location", "max(j.starts_on, ?2)")} AS location, ${columnOn("call_time", "max(j.starts_on, ?2)")} AS call_time
       FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id AND d.org_id = j.org_id
       WHERE j.org_id = ?1 AND j.status = 'confirmed' AND coalesce(j.ends_on, j.starts_on) >= ?2
       ORDER BY max(j.starts_on, ?2), coalesce(j.ends_on, j.starts_on), j.title, j.id LIMIT ${JOBS}`,
    ).bind(org.id, today),
    env.DB.prepare(
      `SELECT a.link_id, a.package_id, p.title AS package, l.name AS link, a.answer, a.comment, a.updated_at, m.id AS model_id, m.name
       FROM package_answers a JOIN package_links l ON l.id = a.link_id AND l.org_id = a.org_id JOIN packages p ON p.id = a.package_id AND p.org_id = a.org_id JOIN models m ON m.id = a.model_id AND m.org_id = a.org_id
       WHERE a.org_id = ? AND (a.answer IS NOT NULL OR a.comment <> '') ORDER BY a.updated_at DESC, m.name LIMIT ${ANSWERS}`,
    ).bind(org.id),
  ]);
  const found = jobs.results as Omit<HomeJob, "people">[];
  const said = answers.results as (Omit<HomeAnswer, "model"> & { model_id: string; name: string })[];
  const [people, faces] = await Promise.all([peopleOn(org, found.map((job) => job.id)), facesOf(org, said.map((a) => a.model_id))]);
  return {
    jobs: found.map((job) => ({ ...job, people: people[job.id] ?? [] })),
    answers: said.map(({ model_id, name, ...rest }) => ({ ...rest, model: { id: model_id, name, src: faces[model_id] ?? null } })),
  };
}
