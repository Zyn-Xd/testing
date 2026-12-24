import { requireModel } from "@/lib/platform/me/visit";
import { sendHours } from "@/lib/platform/shoots/sent-hours";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ model: string }> }) => {
  const visit = await requireModel(request, (await params).model);
  await limit(request, `my-hours:${visit.model_id}`, { mine: 100, everyone: 100, window: 3_600_000 });
  return reply({ id: await sendHours(visit, await readJson(request, 3000)) }, 201);
});
