import { oneOf } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { changeRole, removePerson } from "@/lib/platform/team/people";
import { roles } from "@/lib/platform/team/rules";
import { readJson, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Params) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "manage");
  await changeRole(member, id, oneOf((await readJson(request, 500)).role, roles, "The role"));
  return reply({ ok: true });
});

/** Anyone may ask, because leaving is removing yourself. The rules refuse everything else. */
export const DELETE = route(async (request, { params }: Params) => {
  const { org, id } = await params;
  await removePerson(await requireMember(request, org, "read"), id);
  return reply({ ok: true });
});
