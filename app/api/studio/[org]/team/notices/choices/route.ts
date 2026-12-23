import { requireMember } from "@/lib/platform/session";
import { chooseNotices } from "@/lib/platform/team/notify";
import { readJson, reply, route } from "@/lib/server/http";

/** The kinds of notification the signed-in person wants in this workspace. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  await chooseNotices(await requireMember(request, (await params).org, "read"), await readJson(request, 500));
  return reply({ ok: true });
});
