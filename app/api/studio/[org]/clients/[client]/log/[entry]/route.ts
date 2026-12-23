import { needOwned, removeOwned } from "@/lib/platform/clients/changes";
import { checkEntry } from "@/lib/platform/clients/input";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string; entry: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, client, entry } = await params;
  const { org: { id: orgId } } = await requireMember(request, org, "write");
  await needOwned("client_log", orgId, client, entry);
  const { kind, day, summary } = checkEntry(await readJson(request));
  await env.DB.prepare("UPDATE client_log SET kind = ?, day = ?, summary = ? WHERE id = ? AND client_id = ? AND org_id = ?").bind(kind, day, summary, entry, client, orgId).run();
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, client, entry } = await params;
  const { org: { id: orgId } } = await requireMember(request, org, "write");
  await removeOwned("client_log", orgId, client, entry);
  return reply({ ok: true });
});
