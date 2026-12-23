import { needAssignee, needOwned, removeOwned } from "@/lib/platform/clients/changes";
import { checkTask } from "@/lib/platform/clients/input";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string; task: string }> };

/** `{ done }` on its own ticks or unticks it. Anything else changes what it says, when it's due and who does it. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, client, task } = await params;
  const { org: { id: orgId } } = await requireMember(request, org, "write");
  await needOwned("client_tasks", orgId, client, task);
  const input = await readJson(request);
  if (typeof input.done === "boolean") {
    // Ticking twice keeps the first time.
    await env.DB.prepare("UPDATE client_tasks SET done_at = CASE WHEN ?1 THEN coalesce(done_at, ?2) END WHERE id = ?3 AND client_id = ?4 AND org_id = ?5").bind(input.done ? 1 : 0, Date.now(), task, client, orgId).run();
  } else {
    const { title, due_on } = checkTask(input);
    await env.DB.prepare("UPDATE client_tasks SET title = ?, due_on = ?, assignee_id = ? WHERE id = ? AND client_id = ? AND org_id = ?").bind(title, due_on, await needAssignee(orgId, input.assignee_id), task, client, orgId).run();
  }
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, client, task } = await params;
  const { org: { id: orgId } } = await requireMember(request, org, "write");
  await removeOwned("client_tasks", orgId, client, task);
  return reply({ ok: true });
});
