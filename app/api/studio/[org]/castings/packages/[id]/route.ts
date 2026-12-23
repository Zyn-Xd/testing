import { deletePackage, packageDetail, updatePackage } from "@/lib/platform/castings/packages";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "read");
  return reply(await packageDetail(member.org.id, id));
});
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await updatePackage(member, id, await readJson(request, 60_000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await deletePackage(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
