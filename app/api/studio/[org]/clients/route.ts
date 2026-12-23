import { addClient } from "@/lib/platform/clients/changes";
import { checkClient } from "@/lib/platform/clients/input";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ id: await addClient(member, checkClient(await readJson(request))) }, 201);
});
