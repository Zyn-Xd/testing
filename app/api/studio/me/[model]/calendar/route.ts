import { makeDiaryLink } from "@/lib/platform/me/diary";
import { requireModel } from "@/lib/platform/me/visit";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ model: string }> }) => {
  const visit = await requireModel(request, (await params).model);
  return reply({ path: await makeDiaryLink(visit, (await readJson(request, 1000)).until) }, 201);
});
