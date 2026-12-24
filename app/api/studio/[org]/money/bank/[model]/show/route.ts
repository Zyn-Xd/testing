import { showBank } from "@/lib/platform/money/bank";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

/** A POST, because it writes a line in the history. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; model: string }> }) => {
  const { org, model } = await params;
  return reply(await showBank(await requireMember(request, org, "money"), model));
});
