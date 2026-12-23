import { removeSearch } from "@/lib/platform/models/searches";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; search: string }> }) => {
  const { org, search } = await params;
  await removeSearch(await requireMember(request, org, "write"), search);
  return reply({ ok: true });
});
