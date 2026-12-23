import { bookingsCalendar, calendarFile } from "@/lib/platform/bookings/calendar";
import { filtersFrom } from "@/lib/platform/bookings/input";
import { calendarEntries } from "@/lib/platform/bookings/queries";
import { requireMember } from "@/lib/platform/session";
import { route } from "@/lib/server/http";

/** A calendar file of every booking that matches the list's filters. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "read");
  return calendarFile(bookingsCalendar(await calendarEntries(member, filtersFrom(request))), "bookings");
});
