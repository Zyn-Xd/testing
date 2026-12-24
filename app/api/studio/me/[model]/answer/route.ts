import { requireModel } from "@/lib/platform/me/visit";
import { answerFromPage } from "@/lib/platform/models/answers";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ model: string }> }) => {
  await answerFromPage(await requireModel(request, (await params).model), await readJson(request, 2000));
  return reply({ ok: true });
});
