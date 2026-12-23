import { getCore } from "@/lib/platform/core";
import { oneOf, text } from "@/lib/platform/input";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { most } from "@/lib/platform/site/rules";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; model: string }> };

const choices = ["name", "photo", "sizes"] as const;
const words = { name: "only the name", photo: "the name and photo", sizes: "the name, photo and measurements" };

/** Lets the site show one model, or changes what it shows with { shows, page }. `page: true` gives them their own page, and has to be sent each time to keep it. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, model: id } = await params;
  const member = await requireMember(request, org, "manage");
  const model = await getCore("models", member.org.id, id);
  if (model.status !== "active") throw new Refuse(409, "Only active models can be shown.");
  const input = await readJson(request, 1000);
  const shows = input.shows === undefined ? "name" : oneOf(input.shows, choices, "What visitors see");
  const page = input.page === true;
  // Left as it is unless it is sent, so choosing what visitors see doesn't clear it.
  const board = input.board === undefined ? null : text(input.board, "The board", 40, false);
  if (page && shows === "name") throw new Refuse(400, "Show their photo first. A name on its own can’t have a page.");
  const count = await env.DB.prepare("SELECT count(*) AS n FROM site_models WHERE org_id = ? AND model_id <> ?").bind(member.org.id, id).first<{ n: number }>();
  if ((count?.n ?? 0) >= most.models) throw new Refuse(409, `The website can show up to ${most.models} models.`);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO site_models (org_id, model_id, position, added_at, shows, page, board) SELECT ?1, ?2, coalesce(max(position), -1) + 1, ?3, ?4, ?5, coalesce(?6, '') FROM site_models WHERE org_id = ?1 ON CONFLICT (org_id, model_id) DO UPDATE SET shows = excluded.shows, page = excluded.page, board = coalesce(?6, board)").bind(member.org.id, id, Date.now(), shows, page ? 1 : 0, board),
    logged(member, `put ${words[shows]}${page ? ", and a page with all portfolio photos," : ""} on the website for`, model.name, id),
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
