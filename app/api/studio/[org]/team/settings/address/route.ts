import { requireMember } from "@/lib/platform/session";
import { changeHandle } from "@/lib/platform/team/settings";
import { readJson, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string }> };

export const PUT = route(async (request, { params }: Params) => {
  const member = await requireMember(request, (await params).org, "manage");
  return reply({ handle: await changeHandle(member, (await readJson(request, 500)).handle) });
});
