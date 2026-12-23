import { requireMember } from "@/lib/platform/session";
import { cancelInvite, renewInvite } from "@/lib/platform/team/invites";
import { reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string; id: string }> };

/** Makes a new link and ends the old one. */
export const POST = route(async (request, { params }: Params) => {
  const { org, id } = await params;
  return reply(await renewInvite(await requireMember(request, org, "manage"), id), 201);
});

export const DELETE = route(async (request, { params }: Params) => {
  const { org, id } = await params;
  await cancelInvite(await requireMember(request, org, "manage"), id);
  return reply({ ok: true });
});
