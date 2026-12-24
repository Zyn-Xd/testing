import { acceptModelInvite } from "@/lib/platform/me/accounts";
import { requireUser } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ token: string }> }) => {
  await limit(request, "model-invite", { mine: 20, everyone: 1000, window: 3_600_000 });
  return reply({ model: await acceptModelInvite((await params).token, await requireUser(request)) });
});
