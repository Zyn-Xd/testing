import { saveFirstNumber } from "@/lib/platform/money/numbers";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "money");
  await saveFirstNumber(member, await readJson(request));
  return reply({ ok: true });
});
