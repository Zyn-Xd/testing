import { addApartment, listApartments } from "@/lib/platform/apartments/apartments";
import { todayIn } from "@/lib/platform/bookings/days";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string }> };
/** Every apartment with who sleeps there tonight. */
export const GET = route(async (request, { params }: Args) => {
  const member = await requireMember(request, (await params).org, "read");
  const today = todayIn(member.org.timezone);
  return reply({ apartments: await listApartments(member, today, today) });
});
export const POST = route(async (request, { params }: Args) => {
  const member = await requireMember(request, (await params).org, "money");
  return reply({ id: await addApartment(member, await readJson(request)) }, 201);
});
