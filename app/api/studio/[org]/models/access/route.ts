import { saveAccess } from "@/lib/platform/me/access";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

// Showing pay to models is a decision about money, so it needs that permission.
export const PUT = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  await saveAccess(await requireMember(request, (await params).org, "money"), await readJson(request, 1000));
  return reply({ ok: true });
});
