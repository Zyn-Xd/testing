import { requireMember } from "@/lib/platform/session";
import { getTalk } from "@/lib/platform/talks/agency";
import { markRead } from "@/lib/platform/talks/lines";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await getTalk(member, id);
  await markRead(member.org.id, id, member.user.id, await readJson(request, 200));
  return reply({ ok: true });
});
