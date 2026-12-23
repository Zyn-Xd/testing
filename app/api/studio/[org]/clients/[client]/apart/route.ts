import { setApart } from "@/lib/platform/clients/apart";
import { needClient } from "@/lib/platform/clients/queries";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Says this client is a different one from those in `from`. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; client: string }> }) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "write");
  await setApart(member, await needClient(member.org.id, client), await readJson(request, 5000));
  return reply({ ok: true });
});
