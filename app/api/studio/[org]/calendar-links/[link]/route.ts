import { cancelCalendarLink } from "@/lib/platform/bookings/feed";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; link: string }> }) => {
  const { org, link } = await params;
  await cancelCalendarLink(await requireMember(request, org, "read"), link);
  return reply({ ok: true });
});
