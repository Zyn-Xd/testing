import { saveBilling } from "@/lib/platform/clients/changes";
import { checkBilling } from "@/lib/platform/clients/input";
import { needClient } from "@/lib/platform/clients/queries";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "money");
  const { id, name } = await needClient(member.org.id, client);
  await env.DB.batch([saveBilling(member.org.id, id, checkBilling(await readJson(request))), logged(member, "changed the billing details of", name, id)]);
  return reply({ ok: true });
});
