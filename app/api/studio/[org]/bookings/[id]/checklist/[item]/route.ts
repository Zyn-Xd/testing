import { requireMember } from "@/lib/platform/session";
import { env, type Statement } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; item: string }> };

async function mustChange(statement: Statement) {
  if (!(await statement.first())) throw new Refuse(404, "That item isn’t on the list any more.");
  return reply({ ok: true });
}

export const PUT = route(async (request, { params }: Context) => {
  const { org, id, item } = await params;
  const member = await requireMember(request, org, "write");
  const { done } = await readJson(request, 1000);
  if (typeof done !== "boolean") throw new Refuse(400, "Say whether the item is done.");
  return mustChange(env.DB.prepare("UPDATE booking_items SET done = ? WHERE id = ? AND job_id = ? AND org_id = ? RETURNING id").bind(Number(done), item, id, member.org.id));
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, id, item } = await params;
  const member = await requireMember(request, org, "write");
  return mustChange(env.DB.prepare("DELETE FROM booking_items WHERE id = ? AND job_id = ? AND org_id = ? RETURNING id").bind(item, id, member.org.id));
});
