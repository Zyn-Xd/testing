import { requireUser } from "@/lib/platform/session";
import { acceptInvite } from "@/lib/platform/team/invites";
import { limit } from "@/lib/server/auth";
import { reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ token: string }> };

export const POST = route(async (request, { params }: Params) => {
  await limit(request, "team-invite", { mine: 20, everyone: 1000, window: 3_600_000 });
  return reply({ handle: await acceptInvite((await params).token, await requireUser(request)) });
});
