import { acceptClientInvite } from "@/lib/platform/client-area/accounts";
import { requireUser } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ token: string }> }) => {
  await limit(request, "client-invite", { mine: 20, everyone: 1000, window: 3_600_000 });
  return reply({ client: await acceptClientInvite((await params).token, await requireUser(request)) });
});
