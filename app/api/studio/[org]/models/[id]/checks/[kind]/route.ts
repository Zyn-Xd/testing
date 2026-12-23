import { removeCheck, saveCheck } from "@/lib/platform/models/checks";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; kind: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id, kind } = await params;
  await saveCheck(await requireMember(request, org, "write"), id, kind, await readJson(request, 2000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id, kind } = await params;
  await removeCheck(await requireMember(request, org, "write"), id, kind);
  return reply({ ok: true });
});
