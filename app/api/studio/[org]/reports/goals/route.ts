import { setGoal } from "@/lib/platform/reports/goals";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "manage");
  await setGoal(member, await readJson(request, 1000));
  return reply({ ok: true }, 201);
});
