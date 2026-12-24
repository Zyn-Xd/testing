import { requireMember } from "@/lib/platform/session";
import { removeLevel } from "@/lib/platform/training/plans";
import { reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await removeLevel(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
