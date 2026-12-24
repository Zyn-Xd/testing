import { closeAccount } from "@/lib/platform/me/accounts";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; user: string }> }) => {
  const { org, id, user } = await params;
  await closeAccount(await requireMember(request, org, "write"), id, user);
  return reply({ ok: true });
});
