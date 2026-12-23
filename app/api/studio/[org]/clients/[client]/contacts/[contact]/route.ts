import { changeContact, needOwned, removeContact } from "@/lib/platform/clients/changes";
import { checkContact } from "@/lib/platform/clients/input";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string; contact: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, client, contact } = await params;
  const { org: { id: orgId } } = await requireMember(request, org, "write");
  await needOwned("client_contacts", orgId, client, contact);
  await changeContact(orgId, client, contact, checkContact(await readJson(request)));
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, client, contact } = await params;
  const { org: { id: orgId } } = await requireMember(request, org, "write");
  await needOwned("client_contacts", orgId, client, contact);
  await removeContact(orgId, client, contact);
  return reply({ ok: true });
});
