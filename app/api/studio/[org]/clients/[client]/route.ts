import { changeClient } from "@/lib/platform/clients/changes";
import { checkClient } from "@/lib/platform/clients/input";
import { needClient } from "@/lib/platform/clients/queries";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "write");
  const { id } = await needClient(member.org.id, client);
  await changeClient(member, id, checkClient(await readJson(request)));
  return reply({ ok: true });
});
