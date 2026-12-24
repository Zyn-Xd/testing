import { joinAsClient } from "@/lib/platform/client-area/accounts";
import { startSession } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ token: string }> }) => {
  await limit(request, "client-invite", { mine: 20, everyone: 1000, window: 3_600_000 });
  const { userId, client } = await joinAsClient((await params).token, await readJson(request, 2000));
  return reply({ client }, 201, { "set-cookie": await startSession(request, userId) });
});
