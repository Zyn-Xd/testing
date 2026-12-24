import { requireModel } from "@/lib/platform/me/visit";
import { sayStep } from "@/lib/platform/shoots/on-the-day";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ model: string }> }) => {
  const visit = await requireModel(request, (await params).model);
  await limit(request, `my-day:${visit.model_id}`, { mine: 60, everyone: 60, window: 3_600_000 });
  return reply({ id: await sayStep(visit, await readJson(request, 1000)) }, 201);
});
