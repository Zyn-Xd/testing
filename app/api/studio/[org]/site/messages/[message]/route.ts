import { oneOf } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { getMessage } from "@/lib/platform/site/messages";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; message: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org: handle, message } = await params;
  const { org } = await requireMember(request, handle, "manage");
  await getMessage(org.id, message);
  const status = oneOf((await readJson(request, 200)).status, ["open", "done"] as const, "The status");
  await env.DB.prepare("UPDATE site_messages SET status = ? WHERE id = ? AND org_id = ?").bind(status, message, org.id).run();
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org: handle, message } = await params;
  const { org } = await requireMember(request, handle, "manage");
  await getMessage(org.id, message);
  await env.DB.prepare("DELETE FROM site_messages WHERE id = ? AND org_id = ?").bind(message, org.id).run();
  return reply({ ok: true });
});
