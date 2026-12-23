import { requireMember } from "@/lib/platform/session";
import { addTask } from "@/lib/platform/tasks";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ id: await addTask(member, await readJson(request, 2000)) }, 201);
});
