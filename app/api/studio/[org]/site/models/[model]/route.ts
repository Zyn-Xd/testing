import { getCore } from "@/lib/platform/core";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { most } from "@/lib/platform/site/rules";
import { env } from "@/lib/server/env";
import { Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; model: string }> };

/** Lets the site show one model. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, model: id } = await params;
  const member = await requireMember(request, org, "manage");
  const model = await getCore("models", member.org.id, id);
  if (model.status !== "active") throw new Refuse(409, "Only active models can be shown.");
  const count = await env.DB.prepare("SELECT count(*) AS n FROM site_models WHERE org_id = ?").bind(member.org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= most.models) throw new Refuse(409, `The website can show up to ${most.models} models.`);
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO site_models (org_id, model_id, position, added_at) SELECT ?1, ?2, coalesce(max(position), -1) + 1, ?3 FROM site_models WHERE org_id = ?1").bind(member.org.id, id, Date.now()),
    logged(member, "chose a model for the website", model.name, id),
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
