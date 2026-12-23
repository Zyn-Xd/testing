import { oneOf } from "@/lib/platform/input";
import { changeStatus } from "@/lib/platform/models/profile";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await changeStatus(member, id, oneOf((await readJson(request, 1000)).status, ["active", "paused", "archived"] as const, "The status"));
  return reply({ ok: true });
});
