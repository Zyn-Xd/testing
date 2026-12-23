import { bookingsCalendar, calendarFile } from "@/lib/platform/bookings/calendar";
import { sheetEntry, sheetForToken } from "@/lib/platform/bookings/queries";
import { Refuse, route } from "@/lib/server/http";

/** The calendar file for someone with a private call sheet link. */
export const GET = route(async (_request, { params }: { params: Promise<{ token: string }> }) => {
  const sheet = await sheetForToken((await params).token);
  if (!sheet?.starts_on) throw new Refuse(404, "This link has ended.");
  return calendarFile(bookingsCalendar([sheetEntry(sheet)]), "booking");
});
