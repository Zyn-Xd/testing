import { makeKey } from "@/lib/platform/api/keys";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "manage");
  return reply({ key: await makeKey(member, await readJson(request, 2000)) }, 201);
});
