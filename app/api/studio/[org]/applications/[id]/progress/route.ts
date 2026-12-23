import { saveProgress } from "@/lib/platform/models/applications";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** How far an application has got, with the meeting and the team's note. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await saveProgress(await requireMember(request, org, "write"), id, await readJson(request, 10_000));
  return reply({ ok: true });
});
