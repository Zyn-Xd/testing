import { requireMember } from "@/lib/platform/session";
import { changeGuide, deleteGuide } from "@/lib/platform/training/guides";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await changeGuide(await requireMember(request, org, "write"), id, await readJson(request, 2000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await deleteGuide(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
