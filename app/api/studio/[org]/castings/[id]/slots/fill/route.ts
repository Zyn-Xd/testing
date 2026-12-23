import { fillSlots } from "@/lib/platform/castings/people";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

/** Gives the free appointments to people who have none yet. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ filled: await fillSlots(await requireMember(request, org, "write"), id) });
});
