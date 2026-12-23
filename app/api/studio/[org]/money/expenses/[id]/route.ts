import { deleteExpense, saveExpense } from "@/lib/platform/money/expenses";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "money");
  await saveExpense(member, id, await readJson(request));
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await deleteExpense(await requireMember(request, org, "money"), id);
  return reply({ ok: true });
});
