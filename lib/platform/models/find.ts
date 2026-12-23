import { env } from "../../server/env";
import { can } from "../permissions";
import type { Member } from "../types";
import type { Filters } from "./read";
import { adultIfBornBy, todayIn } from "./rules";
import type { ListedModel } from "./types";

export const PAGE_SIZE = 24;

/** Joins a model's newest measurements as `s`. */
export const LATEST = "LEFT JOIN model_measurements s ON s.model_id = m.id AND s.org_id = m.org_id AND s.taken_on = (SELECT max(taken_on) FROM model_measurements WHERE model_id = m.id AND org_id = m.org_id)";
/** The chosen cover, or else the first photo there is. */
export const COVER = "coalesce(d.cover_id, (SELECT p.id FROM model_photos p WHERE p.model_id = m.id AND p.org_id = m.org_id ORDER BY p.book = 'digitals', p.position LIMIT 1))";

/** People without a height go last, whichever way round it is. */
const orders: Record<Filters["sort"], string> = { name: "", newest: "m.created_at DESC, ", tallest: "s.height DESC NULLS LAST, ", shortest: "s.height NULLS LAST, " };

type Found = Omit<ListedModel, "minor" | "tags"> & { minor: number; tags: string };

/** What the filters mean in the database: the part after WHERE, and its values. It uses models as `m`, model_details as `d` and LATEST. */
export function rosterWhere({ org, role }: Member, filters: Filters) {
  const where = ["m.org_id = ?"];
  const values: unknown[] = [org.id];
  const only = (sql: string, ...bound: unknown[]) => {
    where.push(sql);
    values.push(...bound);
  };

  if (filters.status === "current") where.push("m.status <> 'archived'");
  else only("m.status = ?", filters.status);
  if (filters.search) {
    // Email is searched only for people who may see it, or a search could be used to guess it.
    const places = ["m.name", "coalesce(d.city, '')", ...(can(role, "write") ? ["m.email"] : [])];
    only(`(${places.map((place) => `instr(lower(${place}), lower(?)) > 0`).join(" OR ")})`, ...places.map(() => filters.search));
  }
  for (const kind of ["tag", "skill"] as const)
    if (filters[kind]) only("EXISTS (SELECT 1 FROM model_labels l WHERE l.model_id = m.id AND l.org_id = m.org_id AND l.kind = ? AND l.label = ?)", kind, filters[kind]);
  if (filters.branch === "none") where.push("m.branch_id IS NULL");
  else if (filters.branch) only("m.branch_id = ?", filters.branch);
  for (const { key, min, max } of filters.ranges) {
    if (min !== null) only(`s.${key} >= ?`, min);
    if (max !== null) only(`s.${key} <= ?`, max);
  }
  if (filters.from) {
    only("NOT EXISTS (SELECT 1 FROM model_dates u WHERE u.model_id = m.id AND u.org_id = m.org_id AND u.kind = 'unavailable' AND u.starts_on <= ? AND u.ends_on >= ?)", filters.to, filters.from);
    only(
      "NOT EXISTS (SELECT 1 FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id WHERE jm.model_id = m.id AND jm.org_id = m.org_id AND j.status = 'confirmed' AND j.starts_on <= ? AND coalesce(j.ends_on, j.starts_on) >= ?)",
      filters.to,
      filters.from,
    );
  }

  return { where: where.join(" AND "), values, order: `${orders[filters.sort]}m.name COLLATE NOCASE, m.id` };
}

export async function findModels(member: Member, filters: Filters): Promise<{ models: ListedModel[]; total: number; pages: number }> {
  const { org } = member;
  const { where, values, order } = rosterWhere(member, filters);
  const tables = `FROM models m LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id ${LATEST} WHERE ${where}`;
  const [found, count] = await env.DB.batch<Found | { total: number }>([
    env.DB.prepare(
      `SELECT m.id, m.name, m.status, coalesce(d.city, '') AS city, coalesce(d.born_on > ?, 0) AS minor, ${COVER} AS coverId, s.height,
       (SELECT json_group_array(label) FROM (SELECT label FROM model_labels l WHERE l.model_id = m.id AND l.org_id = m.org_id AND l.kind = 'tag' ORDER BY label)) AS tags,
       (SELECT group_concat(t.note, ', ') FROM model_dates t WHERE t.model_id = m.id AND t.org_id = m.org_id AND t.kind = 'travel' AND t.starts_on <= ? AND t.ends_on >= ?) AS travel
       ${tables} ORDER BY ${order} LIMIT ? OFFSET ?`,
    ).bind(adultIfBornBy(todayIn(org.timezone)), filters.to, filters.from, ...values, PAGE_SIZE, (filters.page - 1) * PAGE_SIZE),
    env.DB.prepare(`SELECT count(*) AS total ${tables}`).bind(...values),
  ]);
  const { total } = count.results[0] as { total: number };
  return {
    models: (found.results as Found[]).map((row) => ({ ...row, minor: row.minor === 1, tags: JSON.parse(row.tags) as string[] })),
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

/** Every tag and skill in use, for the filter menus and suggestions. */
export async function labelsInUse(orgId: string) {
  const { results } = await env.DB.prepare("SELECT kind, min(label) AS label FROM model_labels WHERE org_id = ? GROUP BY kind, label ORDER BY label LIMIT 500").bind(orgId).all<{ kind: "tag" | "skill"; label: string }>();
  const of = (kind: string) => results.filter((row) => row.kind === kind).map((row) => row.label);
  return { tags: of("tag"), skills: of("skill") };
}
