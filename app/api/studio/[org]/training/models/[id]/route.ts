import { requireMember } from "@/lib/platform/session";
import { changePlan } from "@/lib/platform/training/plans";
import { readJson, reply, route } from "@/lib/server/http";

/** Send { show_levels } to let the model see the levels you set, or not. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await changePlan(await requireMember(request, org, "write"), id, await readJson(request, 200));
  return reply({ ok: true });
});
