import { requireModel } from "@/lib/platform/me/visit";
import { removeOwnBank, saveOwnBank } from "@/lib/platform/money/bank";
import { confirmPassword } from "@/lib/platform/team/password";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ model: string }> };
/** Asks for the password again: changing where someone is paid is what a stolen sign-in would be used for. */
export const POST = route(async (request, { params }: Args) => {
  const visit = await requireModel(request, (await params).model);
  const input = await readJson(request);
  await confirmPassword(request, visit.user, input.password);
  await saveOwnBank(visit, input);
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Args) => {
  await removeOwnBank(await requireModel(request, (await params).model));
  return reply({ ok: true });
});
