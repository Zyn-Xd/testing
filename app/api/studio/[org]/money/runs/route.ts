import { addRun } from "@/lib/platform/money/pay-runs";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "money");
  return reply({ id: await addRun(member, await readJson(request, 40_000)) }, 201);
});
