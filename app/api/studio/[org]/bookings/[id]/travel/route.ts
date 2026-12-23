import { saveTravel } from "@/lib/platform/bookings/travel-save";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Saves every journey and stay at once. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await saveTravel(await requireMember(request, org, "write"), id, (await readJson(request, 80_000)).items);
  return reply({ ok: true });
});
