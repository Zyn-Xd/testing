import { requireMember } from "@/lib/platform/session";
import { untell } from "@/lib/platform/me/news";
import { getTalk } from "@/lib/platform/talks/agency";
import { takeBackLine } from "@/lib/platform/talks/lines";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; line: string }> }) => {
  const { org, id, line } = await params;
  const member = await requireMember(request, org, "write");
  await getTalk(member, id);
  await takeBackLine(member.org.id, id, "agency", member.user.id, line);
  await untell(member.org.id, id).run();
  return reply({ ok: true });
});
