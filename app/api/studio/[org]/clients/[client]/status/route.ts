import { needClient } from "@/lib/platform/clients/queries";
import { oneOf } from "@/lib/platform/input";
import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string }> };

/** Archives a client or brings it back. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "write");
  const { id, name, status: now } = await needClient(member.org.id, client);
  const status = oneOf((await readJson(request)).status, ["active", "archived"] as const, "The status");
  if (status !== now)
    await env.DB.batch([
      // A client merged at this very moment stays archived.
      env.DB.prepare("UPDATE clients SET status = ?, updated_at = ? WHERE id = ? AND org_id = ? AND id NOT IN (SELECT from_id FROM client_merges WHERE org_id = ?)").bind(status, Date.now(), id, member.org.id, member.org.id),
      logged(member, status === "archived" ? "archived the client" : "restored the client", name, id),
    ]);
  return reply({ ok: true });
});
