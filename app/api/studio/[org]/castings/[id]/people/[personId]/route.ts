import { movePerson, removePerson } from "@/lib/platform/castings/people";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; personId: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, id, personId } = await params;
  const member = await requireMember(request, org, "write");
  await movePerson(member, id, personId, await readJson(request, 500));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id, personId } = await params;
  await removePerson(await requireMember(request, org, "write"), id, personId);
  return reply({ ok: true });
});
