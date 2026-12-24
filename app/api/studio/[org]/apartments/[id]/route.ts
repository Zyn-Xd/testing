import { deleteApartment, saveApartment } from "@/lib/platform/apartments/apartments";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };
export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await saveApartment(await requireMember(request, org, "money"), id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await deleteApartment(await requireMember(request, org, "money"), id);
  return reply({ ok: true });
});
