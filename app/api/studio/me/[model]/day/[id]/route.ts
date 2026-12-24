import { requireModel } from "@/lib/platform/me/visit";
import { takeBackStep } from "@/lib/platform/shoots/on-the-day";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ model: string; id: string }> }) => {
  const { model, id } = await params;
  await takeBackStep(await requireModel(request, model), id);
  return reply({ ok: true });
});
