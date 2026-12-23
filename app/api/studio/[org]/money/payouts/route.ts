import { addPayout } from "@/lib/platform/money/payouts";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "money");
  return reply({ id: await addPayout(member, await readJson(request)) }, 201);
});
