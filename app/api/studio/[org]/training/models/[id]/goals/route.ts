import { requireMember } from "@/lib/platform/session";
import { addGoal } from "@/lib/platform/training/plans";
import { readJson, reply, route } from "@/lib/server/http";

/** Adds a goal. The model is told. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await addGoal(await requireMember(request, org, "write"), id, await readJson(request)) }, 201);
});
