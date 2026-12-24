import { requireMember } from "@/lib/platform/session";
import { changeGoal, removeGoal } from "@/lib/platform/training/plans";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

/** Send { done } to mark it as reached or not, or the whole goal. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await changeGoal(await requireMember(request, org, "write"), id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await removeGoal(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
