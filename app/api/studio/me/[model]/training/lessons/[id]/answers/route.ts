import { requireModel } from "@/lib/platform/me/visit";
import { answerLesson } from "@/lib/platform/training/own";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

/** Marks one try at the questions, and only then says which answers are right. */
export const POST = route(async (request, { params }: { params: Promise<{ model: string; id: string }> }) => {
  const { model, id } = await params;
  const visit = await requireModel(request, model);
  await limit(request, `training:${visit.user.id}`, { mine: 300, everyone: 300, window: 3_600_000 });
  return reply(await answerLesson(visit, id, await readJson(request, 10_000)));
});
