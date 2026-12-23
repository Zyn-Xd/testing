import { requireMember } from "@/lib/platform/session";
import { listInvites, makeInvite } from "@/lib/platform/team/invites";
import { readJson, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Params) => {
  const { org } = await requireMember(request, (await params).org, "manage");
  return reply({ invites: await listInvites(org.id) });
});
export const POST = route(async (request, { params }: Params) => {
  const member = await requireMember(request, (await params).org, "manage");
  return reply(await makeInvite(member, await readJson(request, 1000)), 201);
});
