import { requireMember } from "@/lib/platform/session";
import { giveGuide } from "@/lib/platform/training/given";
import { readJson, reply, route } from "@/lib/server/http";

/** Gives a guide to models. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply(await giveGuide(await requireMember(request, org, "write"), id, await readJson(request, 40_000)), 201);
});
