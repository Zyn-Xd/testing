import { addTask, needAssignee } from "@/lib/platform/clients/changes";
import { checkTask } from "@/lib/platform/clients/input";
import { needClient } from "@/lib/platform/clients/queries";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, client } = await params;
  const { org: { id: orgId } } = await requireMember(request, org, "write");
  const { id } = await needClient(orgId, client);
  const input = await readJson(request);
  return reply({ id: await addTask(orgId, id, { ...checkTask(input), assignee_id: await needAssignee(orgId, input.assignee_id) }) }, 201);
});
