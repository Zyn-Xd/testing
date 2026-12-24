import { saveDays } from "@/lib/platform/bookings/day-times-save";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Saves the call time and place of each day that differs from the booking. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await saveDays(await requireMember(request, org, "write"), id, await readJson(request, 40_000));
  return reply({ ok: true });
});
