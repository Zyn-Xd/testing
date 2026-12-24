import { deleteMother, saveMother } from "@/lib/platform/money/mothers";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };
export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await saveMother(await requireMember(request, org, "money"), id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await deleteMother(await requireMember(request, org, "money"), id);
  return reply({ ok: true });
});
