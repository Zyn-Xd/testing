import { requireMember } from "@/lib/platform/session";
import { noteStep } from "@/lib/platform/shoots/on-the-day";
import { readJson, reply, route } from "@/lib/server/http";

/** Notes that a model is on the way, there or finished, for someone who phoned in. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ id: await noteStep(member, await readJson(request, 1000)) }, 201);
});
