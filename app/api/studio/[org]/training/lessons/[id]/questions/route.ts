import { requireMember } from "@/lib/platform/session";
import { getLesson, reorder } from "@/lib/platform/training/guides";
import { addQuestion } from "@/lib/platform/training/lessons";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  return reply({ id: await addQuestion(await requireMember(request, org, "write"), id, await readJson(request)) }, 201);
});
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await getLesson(member.org.id, id);
  await reorder(member.org.id, "training_questions", id, await readJson(request, 5000));
  return reply({ ok: true });
});
