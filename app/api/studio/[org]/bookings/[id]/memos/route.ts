import { bookingMemos, sendMemo } from "@/lib/platform/bookings/memos";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };
/** Memos say what a model is paid, so both need `money`. */
export const GET = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  const { people } = await bookingMemos((await requireMember(request, org, "money")).org.id, id);
  return reply({ people });
});
export const POST = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  return reply({ id: await sendMemo(await requireMember(request, org, "money"), id, await readJson(request)) }, 201);
});
