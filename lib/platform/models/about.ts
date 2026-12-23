import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { type Input, items, object, text, whole } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";

export type Credit = { year: number; title: string; client: string };
export type ModelAbout = { bio_en: string; bio_fr: string; instagram: string; credits: Credit[] };
const MOST_CREDITS = 60;

/** What a model's public page says about them. It doesn't check whether they have that page: the caller must. */
export async function modelAbout(orgId: string, modelId: string): Promise<ModelAbout> {
  const [words, credits] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare("SELECT bio_en, bio_fr, instagram FROM model_about WHERE model_id = ? AND org_id = ?").bind(modelId, orgId),
    env.DB.prepare("SELECT year, title, client FROM model_credits WHERE model_id = ? AND org_id = ? ORDER BY year DESC, position").bind(modelId, orgId),
  ]);
  return { bio_en: "", bio_fr: "", instagram: "", ...words.results[0], credits: credits.results as Credit[] };
}

export async function saveAbout(member: Member, id: string, input: Input) {
  const model = await getCore("models", member.org.id, id);
  const instagram = text(input.instagram, "The Instagram name", 31, false).replace(/^@/, "");
  if (instagram && !/^[\w.]{1,30}$/.test(instagram)) throw new Refuse(400, "The Instagram name should be just the name, like @name.");
  const words = [text(input.bio_en, "The biography", 1500, false), text(input.bio_fr, "The French biography", 1500, false)];
  if (words[1] && !words[0]) throw new Refuse(400, "Write the English biography too.");
  const credits = items(input.credits, "pieces of work", MOST_CREDITS).map(object).map((credit): Credit => ({
    year: whole(credit.year, "The year", 1950, new Date().getUTCFullYear() + 1), title: text(credit.title, "What it was", 150), client: text(credit.client, "The client", 100, false),
  }));
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO model_about (model_id, org_id, bio_en, bio_fr, instagram) VALUES (?, ?, ?, ?, ?)").bind(model.id, member.org.id, ...words, instagram),
    env.DB.prepare("DELETE FROM model_credits WHERE model_id = ? AND org_id = ?").bind(model.id, member.org.id),
    env.DB.prepare("INSERT INTO model_credits (model_id, org_id, position, year, title, client) SELECT ?, ?, key, value ->> 'year', value ->> 'title', value ->> 'client' FROM json_each(?)").bind(model.id, member.org.id, JSON.stringify(credits)),
    logged(member, "changed the public page of", model.name, model.id),
  ]);
}
