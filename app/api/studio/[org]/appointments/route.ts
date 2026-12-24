import { addAppointments, listAppointments } from "@/lib/platform/appointments/appointments";
import { todayIn } from "@/lib/platform/bookings/days";
import { day } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string }> };
/** The seven days from `from`, or from today. */
export const GET = route(async (request, { params }: Args) => {
  const member = await requireMember(request, (await params).org, "read");
  const from = day(new URL(request.url).searchParams.get("from"), "The first day", false) ?? todayIn(member.org.timezone);
  return reply({ appointments: (await listAppointments(member, from)).appointments });
});
export const POST = route(async (request, { params }: Args) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ added: await addAppointments(member, await readJson(request)) }, 201);
});
