import { bookingsCalendar, calendarFile } from "@/lib/platform/bookings/calendar";
import { loadSheet, sheetEntry } from "@/lib/platform/bookings/queries";
import { requireMember } from "@/lib/platform/session";
import { Refuse, route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const sheet = await loadSheet((await requireMember(request, org, "read")).org.id, id);
  if (!sheet.starts_on) throw new Refuse(409, "Add the dates first.");
  return calendarFile(bookingsCalendar([sheetEntry(sheet)]), "booking");
});
