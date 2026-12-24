import { saveCredit } from "@/lib/platform/money/credit-terms";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request, { params }: { params: Promise<{ org: string; client: string }> }) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "money");
  await saveCredit(member, client, await readJson(request));
  return reply({ ok: true });
});
