import { askConsent } from "@/lib/platform/models/consents";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await askConsent(await requireMember(request, org, "money"), id, await readJson(request)) }, 201);
});
