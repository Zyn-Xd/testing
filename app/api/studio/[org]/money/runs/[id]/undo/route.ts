import { undoRun } from "@/lib/platform/money/pay-runs";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "money");
  await undoRun(member, id, await readJson(request));
  return reply({ ok: true });
});
