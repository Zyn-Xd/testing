import { requireMember } from "@/lib/platform/session";
import { changeGiven, takeGiven } from "@/lib/platform/training/given";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await changeGiven(await requireMember(request, org, "write"), id, await readJson(request, 200));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await takeGiven(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
