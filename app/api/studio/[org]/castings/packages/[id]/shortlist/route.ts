import { shortlistYeses } from "@/lib/platform/castings/packages";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

/** Moves everyone the client said yes to on to the shortlist. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ moved: await shortlistYeses(await requireMember(request, org, "write"), id) });
});
