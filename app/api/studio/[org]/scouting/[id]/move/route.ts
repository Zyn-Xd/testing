import { moveScouted } from "@/lib/platform/scouting/scouting";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Moves someone to another step, or only adds a line to their log. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await moveScouted(await requireMember(request, org, "write"), id, await readJson(request));
  return reply({ ok: true }, 201);
});
