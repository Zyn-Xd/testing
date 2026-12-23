import { saveApplySettings } from "@/lib/platform/models/applications";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Opens or closes the form on the website, and changes its words. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  await saveApplySettings(await requireMember(request, (await params).org, "manage"), await readJson(request, 6000));
  return reply({ ok: true });
});
