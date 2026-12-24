import { takeBackCost } from "@/lib/platform/me/costs";
import { requireModel } from "@/lib/platform/me/visit";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ model: string; id: string }> }) => {
  const { model, id } = await params;
  await takeBackCost(await requireModel(request, model), id);
  return reply({ ok: true });
});
