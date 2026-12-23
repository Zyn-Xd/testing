import { changeBranch, deleteBranch } from "@/lib/platform/branches";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await changeBranch(await requireMember(request, org, "manage"), id, await readJson(request, 2000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await deleteBranch(await requireMember(request, org, "manage"), id);
  return reply({ ok: true });
});
