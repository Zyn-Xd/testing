import { requireMember } from "@/lib/platform/session";
import { startTalks } from "@/lib/platform/talks/agency";
import { readJson, reply, route } from "@/lib/server/http";

/** Starts a conversation with each model or client named. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  const ids = await startTalks(member, await readJson(request, 40_000));
  return reply({ id: ids[0], count: ids.length }, 201);
});
