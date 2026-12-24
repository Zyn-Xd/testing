import { requireModel } from "@/lib/platform/me/visit";
import { readLesson } from "@/lib/platform/training/own";
import { readJson, reply, route } from "@/lib/server/http";

/** Notes that a lesson without questions has been read. `changed_at` says which version was on screen. */
export const POST = route(async (request, { params }: { params: Promise<{ model: string; id: string }> }) => {
  const { model, id } = await params;
  return reply(await readLesson(await requireModel(request, model), id, await readJson(request, 200)));
});
