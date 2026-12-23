import { searchEverything } from "@/lib/platform/search";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "read");
  return reply({ groups: await searchEverything(member, new URL(request.url).searchParams.get("q")) });
});
