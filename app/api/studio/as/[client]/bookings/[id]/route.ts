import { bookingsCalendar, calendarFile } from "@/lib/platform/bookings/calendar";
import { sheetEntry } from "@/lib/platform/bookings/queries";
import { clientBooking } from "@/lib/platform/client-area/bookings";
import { requireClient } from "@/lib/platform/client-area/visit";
import { Refuse, route } from "@/lib/server/http";

/** One booking as a file for a calendar app. */
export const GET = route(async (request, { params }: { params: Promise<{ client: string; id: string }> }) => {
  const { client, id } = await params;
  const sheet = await clientBooking(await requireClient(request, client), id);
  if (!sheet?.starts_on) throw new Refuse(404, "That booking isn’t here, or has no dates yet.");
  return calendarFile(bookingsCalendar([sheetEntry(sheet)]), "booking");
});
