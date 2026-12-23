import { deleteSlot, fillSlot } from "@/lib/platform/castings/people";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; slotId: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id, slotId } = await params;
  const member = await requireMember(request, org, "write");
  await fillSlot(member, id, slotId, await readJson(request, 500));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id, slotId } = await params;
  await deleteSlot(await requireMember(request, org, "write"), id, slotId);
  return reply({ ok: true });
});
