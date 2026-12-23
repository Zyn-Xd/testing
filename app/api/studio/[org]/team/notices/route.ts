import { requireMember } from "@/lib/platform/session";
import { pageNumber } from "@/lib/platform/team/history";
import { listNotices, markRead, unreadCount } from "@/lib/platform/team/notify";
import { readJson, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Params) => {
  const { org, user } = await requireMember(request, (await params).org, "read");
  const [list, unread] = await Promise.all([listNotices(org.id, user.id, pageNumber(new URL(request.url).searchParams.get("page") ?? undefined)), unreadCount(org.id, user.id)]);
  return reply({ ...list, unread });
});
/** Marks one as read when there's an id, or all of them. */
export const PUT = route(async (request, { params }: Params) => {
  const { org, user } = await requireMember(request, (await params).org, "read");
  const { id } = await readJson(request, 500);
  await markRead(org.id, user.id, typeof id === "string" ? id : null);
  return reply({ ok: true });
});
