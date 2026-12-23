import { setStatus } from "@/lib/platform/castings/castings";
import { statuses } from "@/lib/platform/castings/rules";
import { oneOf } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await setStatus(member, id, oneOf((await readJson(request, 500)).status, statuses, "The status"));
  return reply({ ok: true });
});
