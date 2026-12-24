import { calendarFile } from "@/lib/platform/bookings/calendar";
import { diaryForToken } from "@/lib/platform/me/diary";
import { Refuse, route } from "@/lib/server/http";

// Not limited by address, because calendar apps ask from a few shared ones. The link itself can't be guessed.
export const GET = route(async (_request, { params }: { params: Promise<{ token: string }> }) => {
  const calendar = await diaryForToken((await params).token);
  if (!calendar) throw new Refuse(404, "This calendar link has ended.");
  return calendarFile(calendar, "diary");
});
