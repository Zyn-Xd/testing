import { copyCasting } from "@/lib/platform/castings/castings";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

/** Makes a new draft with the same brief and roles. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await copyCasting(await requireMember(request, org, "write"), id) }, 201);
});
