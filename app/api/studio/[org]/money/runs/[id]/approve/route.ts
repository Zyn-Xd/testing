import { approveRun, withdrawApproval } from "@/lib/platform/money/approval";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };
export const POST = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "money");
  await approveRun(member, id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await withdrawApproval(await requireMember(request, org, "money"), id);
  return reply({ ok: true });
});
