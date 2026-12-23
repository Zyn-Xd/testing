import { appointmentsCalendar, calendarFile } from "@/lib/platform/bookings/calendar";
import { castingDetail } from "@/lib/platform/castings/castings";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

/** A casting's appointments as a calendar file. Free ones are left out. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const { casting, slots } = await castingDetail((await requireMember(request, org, "read")).org.id, id);
  const taken = slots.filter((slot) => slot.person_id).map(({ id, day, starts, ends, place, person_name }) => ({ id, day, starts, ends, title: `${casting.title}: ${person_name}`, place: place || casting.location }));
  return calendarFile(appointmentsCalendar(taken), "appointments");
});
