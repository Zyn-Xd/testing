import { makeCalendarLink } from "@/lib/platform/bookings/feed";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "read");
  return reply({ path: await makeCalendarLink(member, (await readJson(request, 1000)).until) }, 201);
});
