import { calendarFile } from "@/lib/platform/bookings/calendar";
import { calendarForToken } from "@/lib/platform/bookings/feed";
import { Refuse, route } from "@/lib/server/http";

// Calendar apps ask from a few shared addresses, so a limit per address would stop honest ones. The link itself can't be guessed.
export const GET = route(async (_request, { params }: { params: Promise<{ token: string }> }) => {
  const calendar = await calendarForToken((await params).token);
  if (!calendar) throw new Refuse(404, "This calendar link has ended.");
  return calendarFile(calendar, "bookings");
});
