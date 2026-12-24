import { changeClientAccount, closeClientAccount } from "@/lib/platform/client-area/accounts";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string; user: string }> };

/** Send { money: true } to show this person quotes and invoices, or false to stop. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, client, user } = await params;
  const member = await requireMember(request, org, "write");
  await changeClientAccount(member, client, user, await readJson(request, 200));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, client, user } = await params;
  await closeClientAccount(await requireMember(request, org, "write"), client, user);
  return reply({ ok: true });
});
