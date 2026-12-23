import { changeClient } from "@/lib/platform/clients/changes";
import { checkClient } from "@/lib/platform/clients/input";
import { editable, needClient, tagsOf } from "@/lib/platform/clients/queries";
import { needUnchanged } from "@/lib/platform/seen";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request);
  const now = await needClient(member.org.id, client);
  await needUnchanged(input.seen, editable(now, await tagsOf(member.org.id, now.id)), "client");
  await changeClient(member, now.id, checkClient(input));
  return reply({ ok: true });
});
