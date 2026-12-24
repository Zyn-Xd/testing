import { requireMember } from "@/lib/platform/session";
import { changeQuestion, deleteQuestion } from "@/lib/platform/training/lessons";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await changeQuestion(await requireMember(request, org, "write"), id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await deleteQuestion(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
