import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, text } from "../input";
import { newId } from "../secrets";
import type { Member } from "../types";
import { readFilters } from "./read";
import { sizes } from "./rules";

const MOST = 30;
const kept = ["search", "status", "tag", "skill", "branch", "from", "to", ...sizes.flatMap(({ key }) => [`${key}Min`, `${key}Max`]), "sort"];

export type SavedSearch = { id: string; name: string; query: string };
/** The part of an address that says what is searched for, always in the same order, so two like searches look the same. */
export function searchOf(params: URLSearchParams) {
  const found = new URLSearchParams();
  for (const key of kept) {
    const value = params.get(key);
    if (value && !(key === "status" && value === "current")) found.set(key, value);
  }
  return found.toString();
}
export const listSearches = async (orgId: string) =>
  (await env.DB.prepare("SELECT id, name, query FROM model_searches WHERE org_id = ? ORDER BY name COLLATE NOCASE").bind(orgId).all<SavedSearch>()).results;

export async function saveSearch({ org }: Member, input: Input) {
  const name = text(input.name, "The name", 60);
  const params = new URLSearchParams(text(input.query, "The search", 600));
  readFilters(params); // Refuses a search that wouldn't open.
  const query = searchOf(params);
  if (!query) throw new Refuse(400, "Search for something first.");
  const id = newId();
  const [made] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO model_searches (id, org_id, name, query, created_at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT count(*) FROM model_searches WHERE org_id = ?2) < ${MOST} AND NOT EXISTS (SELECT 1 FROM model_searches WHERE org_id = ?2 AND name = ?3) RETURNING id`).bind(id, org.id, name, query, Date.now()),
  ]);
  if (!made.results.length) throw new Refuse(409, `There is already a search with that name, or there are ${MOST} of them.`);
  return id;
}
export async function removeSearch({ org }: Member, id: string) {
  if (!(await env.DB.prepare("DELETE FROM model_searches WHERE id = ? AND org_id = ? RETURNING id").bind(id, org.id).first())) throw new Refuse(404, "That search doesn’t exist.");
}
