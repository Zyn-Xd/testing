import { requireMember } from "@/lib/platform/session";
import { addLesson, getGuide, reorder } from "@/lib/platform/training/guides";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  return reply({ id: await addLesson(await requireMember(request, org, "write"), id, await readJson(request, 1000)) }, 201);
});
/** Puts the lessons in a new order. Send every id. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await getGuide(member.org.id, id);
  await reorder(member.org.id, "training_lessons", id, await readJson(request, 5000));
  return reply({ ok: true });
});
