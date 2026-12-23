import { requireMember } from "@/lib/platform/session";
import { deleteNews } from "@/lib/platform/team/news";
import { reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string; id: string }> };

export const DELETE = route(async (request, { params }: Params) => {
  const { org, id } = await params;
  await deleteNews(await requireMember(request, org, "manage"), id);
  return reply({ ok: true });
});
