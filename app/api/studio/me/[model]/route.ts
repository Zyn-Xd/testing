import { requireModel } from "@/lib/platform/me/visit";
import { addOwnDates, removeOwnDates } from "@/lib/platform/models/own-page";
import { readDates } from "@/lib/platform/models/read";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ model: string }> };

export const POST = route(async (request, { params }: Args) => {
  const visit = await requireModel(request, (await params).model);
  return reply({ id: await addOwnDates(visit, readDates(await readJson(request, 2000))) }, 201);
});
export const DELETE = route(async (request, { params }: Args) => {
  const visit = await requireModel(request, (await params).model);
  await removeOwnDates(visit, (await readJson(request, 1000)).id);
  return reply({ ok: true });
});
