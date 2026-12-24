import { requireModel } from "@/lib/platform/me/visit";
import { addOwnNote } from "@/lib/platform/training/plans";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

/** Adds a note of their own to their plan. The agency can read it. */
export const POST = route(async (request, { params }: { params: Promise<{ model: string }> }) => {
  const visit = await requireModel(request, (await params).model);
  await limit(request, `training-notes:${visit.user.id}`, { mine: 60, everyone: 60, window: 3_600_000 });
  return reply({ id: await addOwnNote(visit, await readJson(request)) }, 201);
});
