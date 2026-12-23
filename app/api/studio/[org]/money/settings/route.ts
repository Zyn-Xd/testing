import { saveSettings } from "@/lib/platform/money/settings";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "money");
  await saveSettings(member, await readJson(request));
  return reply({ ok: true });
});
