import { deleteScouted, saveScouted } from "@/lib/platform/scouting/scouting";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };
export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await saveScouted(await requireMember(request, org, "write"), id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await deleteScouted(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
