import { requireModel } from "@/lib/platform/me/visit";
import { removeOwnNote } from "@/lib/platform/training/plans";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ model: string; id: string }> }) => {
  const { model, id } = await params;
  await removeOwnNote(await requireModel(request, model), id);
  return reply({ ok: true });
});
