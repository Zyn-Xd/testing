import { requireModel } from "@/lib/platform/me/visit";
import { takeBackHours } from "@/lib/platform/shoots/sent-hours";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ model: string; id: string }> }) => {
  const { model, id } = await params;
  await takeBackHours(await requireModel(request, model), id);
  return reply({ ok: true });
});
