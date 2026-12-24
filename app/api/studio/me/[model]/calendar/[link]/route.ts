import { cancelDiaryLink } from "@/lib/platform/me/diary";
import { requireModel } from "@/lib/platform/me/visit";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ model: string; link: string }> }) => {
  const { model, link } = await params;
  await cancelDiaryLink(await requireModel(request, model), link);
  return reply({ ok: true });
});
