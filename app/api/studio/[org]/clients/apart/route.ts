import { forgetApart } from "@/lib/platform/clients/apart";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

/** Forgets every "these are different", so all possible duplicates show again. */
export const DELETE = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  await forgetApart(await requireMember(request, (await params).org, "write"));
  return reply({ ok: true });
});
