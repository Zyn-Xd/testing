import { addScouted } from "@/lib/platform/scouting/scouting";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ id: await addScouted(member, await readJson(request)) }, 201);
});
