import { addStay } from "@/lib/platform/apartments/apartments";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await addStay(await requireMember(request, org, "money"), id, await readJson(request)) }, 201);
});
