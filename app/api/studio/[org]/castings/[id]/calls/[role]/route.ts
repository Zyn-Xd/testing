import { removeCall, saveCall } from "@/lib/platform/castings/calls";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; role: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id, role } = await params;
  await saveCall(await requireMember(request, org, "manage"), id, role, await readJson(request, 10_000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id, role } = await params;
  await removeCall(await requireMember(request, org, "manage"), id, role);
  return reply({ ok: true });
});
