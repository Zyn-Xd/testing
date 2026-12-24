import { calendarFile } from "@/lib/platform/bookings/calendar";
import { requireModel } from "@/lib/platform/me/visit";
import { loadItinerary } from "@/lib/platform/shoots/itinerary";
import { itineraryCalendar } from "@/lib/platform/shoots/itinerary-lines";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ model: string; job: string }> }) => {
  const { model, job } = await params;
  const plan = await loadItinerary(await requireModel(request, model), job);
  return calendarFile(itineraryCalendar(plan, plan.title), "itinerary");
});
