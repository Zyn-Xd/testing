import { dropConsent } from "@/lib/platform/models/consents";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; consent: string }> }) => {
  const { org, id, consent } = await params;
  await dropConsent(await requireMember(request, org, "money"), id, consent);
  return reply({ ok: true });
});
