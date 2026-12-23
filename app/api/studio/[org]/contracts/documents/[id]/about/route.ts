import { changeAbout } from "@/lib/platform/contracts/documents";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Changes the client, model or booking of a draft. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  return reply(await changeAbout(member, id, await readJson(request, 2000)));
});
