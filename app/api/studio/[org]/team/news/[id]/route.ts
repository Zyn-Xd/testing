import { requireMember } from "@/lib/platform/session";
import { changeNews, deleteNews } from "@/lib/platform/team/news";
import { readJson, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Params) => {
  const { org, id } = await params;
  await changeNews(await requireMember(request, org, "manage"), id, await readJson(request, 6000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Params) => {
  const { org, id } = await params;
  await deleteNews(await requireMember(request, org, "manage"), id);
  return reply({ ok: true });
});
