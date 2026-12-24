import { removeBank, saveBank } from "@/lib/platform/money/bank";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; model: string }> };
export const POST = route(async (request, { params }: Args) => {
  const { org, model } = await params;
  const member = await requireMember(request, org, "money");
  await saveBank(member, model, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, model } = await params;
  await removeBank(await requireMember(request, org, "money"), model);
  return reply({ ok: true });
});
