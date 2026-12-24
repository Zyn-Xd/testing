import { signScouted } from "@/lib/platform/scouting/scouting";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

/** Makes them a model. Answers with the model's id. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await signScouted(await requireMember(request, org, "write"), id) }, 201);
});
