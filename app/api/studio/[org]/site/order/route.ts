import { items } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { chosenModels, getDraft, touched } from "@/lib/platform/site/data";
import { most } from "@/lib/platform/site/rules";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

/** Saves the order of the menu, or of the models: `{ pages: ids }` or `{ models: ids }`, always the full list. */
export const PUT = route(async (request, { params }: Context) => {
  const { org } = await requireMember(request, (await params).org, "manage");
  const input = await readJson(request);
  const draft = await getDraft(org.id);
  const forPages = input.pages !== undefined;
  const sent = forPages ? items(input.pages, "pages", most.pages) : items(input.models, "models", most.models);
  const saved = (forPages ? draft.pages : await chosenModels(org.id)).map((row) => row.id);
  if (sent.length !== saved.length || !saved.every((id) => sent.includes(id))) throw new Refuse(409, "The list changed since you opened this page. Reload and try again.");
  const update = forPages ? "UPDATE site_pages SET position = ? WHERE id = ? AND org_id = ?" : "UPDATE site_models SET position = ? WHERE model_id = ? AND org_id = ?";
  await env.DB.batch([...sent.map((id, i) => env.DB.prepare(update).bind(i, id, org.id)), ...(forPages ? [touched(org.id)] : [])]);
  return reply({ ok: true });
});
