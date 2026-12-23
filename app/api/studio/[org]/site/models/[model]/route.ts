import { getCore } from "@/lib/platform/core";
import { oneOf } from "@/lib/platform/input";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { most } from "@/lib/platform/site/rules";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; model: string }> };

const choices = ["name", "photo", "sizes"] as const;
const words = { name: "only the name", photo: "the name and photo", sizes: "the name, photo and measurements" };

/** Lets the site show one model, or changes how much of them it shows with { shows }. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, model: id } = await params;
  const member = await requireMember(request, org, "manage");
  const model = await getCore("models", member.org.id, id);
  if (model.status !== "active") throw new Refuse(409, "Only active models can be shown.");
  const input = await readJson(request, 1000);
  const shows = input.shows === undefined ? "name" : oneOf(input.shows, choices, "What visitors see");
  const count = await env.DB.prepare("SELECT count(*) AS n FROM site_models WHERE org_id = ? AND model_id <> ?").bind(member.org.id, id).first<{ n: number }>();
  if ((count?.n ?? 0) >= most.models) throw new Refuse(409, `The website can show up to ${most.models} models.`);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO site_models (org_id, model_id, position, added_at, shows) SELECT ?1, ?2, coalesce(max(position), -1) + 1, ?3, ?4 FROM site_models WHERE org_id = ?1 ON CONFLICT (org_id, model_id) DO UPDATE SET shows = excluded.shows").bind(member.org.id, id, Date.now(), shows),
    logged(member, `put ${words[shows]} on the website for`, model.name, id),
  ]);
  return reply({ ok: true });
});

/** Hides them from visitors straight away. */
export const DELETE = route(async (request, { params }: Context) => {
  const { org, model: id } = await params;
  const member = await requireMember(request, org, "manage");
  const model = await getCore("models", member.org.id, id);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM site_models WHERE org_id = ? AND model_id = ?").bind(member.org.id, id),
    logged(member, "took a model off the website", model.name, id),
  ]);
  return reply({ ok: true });
});
