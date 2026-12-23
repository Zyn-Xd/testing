import { startSession } from "@/lib/platform/session";
import { joinByInvite } from "@/lib/platform/team/invites";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ token: string }> };

export const POST = route(async (request, { params }: Params) => {
  await limit(request, "team-invite", { mine: 20, everyone: 1000, window: 3_600_000 });
  const { userId, handle } = await joinByInvite((await params).token, await readJson(request, 2000));
  return reply({ handle }, 201, { "set-cookie": await startSession(request, userId) });
});
