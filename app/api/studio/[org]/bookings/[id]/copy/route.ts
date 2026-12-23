import { copyBooking } from "@/lib/platform/bookings/copy";
import { day } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Makes a new enquiry from a booking. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const { starts_on } = await readJson(request);
  return reply({ id: await copyBooking(member, id, day(starts_on, "The first day", false)) }, 201);
});
