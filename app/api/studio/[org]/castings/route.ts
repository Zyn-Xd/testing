import { createCasting } from "@/lib/platform/castings/castings";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ id: await createCasting(member, await readJson(request, 40_000)) }, 201);
});
