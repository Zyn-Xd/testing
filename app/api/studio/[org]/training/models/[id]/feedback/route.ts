import { requireMember } from "@/lib/platform/session";
import { addFeedback } from "@/lib/platform/training/plans";
import { readJson, reply, route } from "@/lib/server/http";

/** Writes feedback about a job or casting they were on: { work: "job:<id>" or "casting:<id>" }. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await addFeedback(await requireMember(request, org, "write"), id, await readJson(request)) }, 201);
});
