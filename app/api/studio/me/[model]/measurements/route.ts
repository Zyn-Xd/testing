import { sendMeasurements, takeBackUpdate } from "@/lib/platform/me/profile";
import { requireModel } from "@/lib/platform/me/visit";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ model: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const visit = await requireModel(request, (await params).model);
  await limit(request, `my-updates:${visit.model_id}`, { mine: 30, everyone: 60, window: 3_600_000 });
  await sendMeasurements(visit, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  await takeBackUpdate(await requireModel(request, (await params).model), "measurements");
  return reply({ ok: true });
});
