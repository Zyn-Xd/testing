import { addEntry } from "@/lib/platform/clients/changes";
import { checkEntry } from "@/lib/platform/clients/input";
import { needClient } from "@/lib/platform/clients/queries";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "write");
  const { id } = await needClient(member.org.id, client);
  return reply({ id: await addEntry(member, id, checkEntry(await readJson(request))) }, 201);
});
