import { addOwnDates, needLink, removeOwnDates } from "@/lib/platform/models/own-page";
import { readDates } from "@/lib/platform/models/read";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ token: string }> };
const slow = (request: Request) => limit(request, "model-page", { mine: 60, everyone: 5000, window: 900_000 });

export const POST = route(async (request, { params }: Args) => {
  await slow(request);
  return reply({ id: await addOwnDates(await needLink((await params).token), readDates(await readJson(request, 2000))) }, 201);
});
export const DELETE = route(async (request, { params }: Args) => {
  await slow(request);
  await removeOwnDates(await needLink((await params).token), (await readJson(request, 1000)).id);
  return reply({ ok: true });
});
