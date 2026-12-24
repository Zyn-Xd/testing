import { changeOwn, removeOwn } from "@/lib/platform/reports/own";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await changeOwn(member, id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await removeOwn(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
