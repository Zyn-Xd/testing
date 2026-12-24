import { chargeStay, deleteStay, saveStay } from "@/lib/platform/apartments/apartments";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string; stay: string }> };
export const PUT = route(async (request, { params }: Args) => {
  const { org, id, stay } = await params;
  await saveStay(await requireMember(request, org, "money"), id, stay, await readJson(request));
  return reply({ ok: true });
});
/** Charges the stay to the model. */
export const POST = route(async (request, { params }: Args) => {
  const { org, id, stay } = await params;
  return reply({ id: await chargeStay(await requireMember(request, org, "money"), id, stay) }, 201);
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, id, stay } = await params;
  await deleteStay(await requireMember(request, org, "money"), id, stay);
  return reply({ ok: true });
});
