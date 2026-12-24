import { requireMember } from "@/lib/platform/session";
import { deleteLesson, renameLesson } from "@/lib/platform/training/guides";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await renameLesson(await requireMember(request, org, "write"), id, await readJson(request, 1000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await deleteLesson(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
