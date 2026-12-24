import { joinAsModel } from "@/lib/platform/me/accounts";
import { startSession } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ token: string }> }) => {
  await limit(request, "model-invite", { mine: 20, everyone: 1000, window: 3_600_000 });
  const { userId, model } = await joinAsModel((await params).token, await readJson(request, 2000));
  return reply({ model }, 201, { "set-cookie": await startSession(request, userId) });
});
