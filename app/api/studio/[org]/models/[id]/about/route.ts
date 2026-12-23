import { saveAbout } from "@/lib/platform/models/about";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await saveAbout(await requireMember(request, org, "write"), id, await readJson(request, 40_000));
  return reply({ ok: true });
});
