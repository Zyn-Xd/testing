import { limit } from "@/lib/server/auth";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";
import { checkBooking } from "@/lib/server/validate";

export const POST = route(async (request) => {
  const input = await readJson(request);
  if (input.website) return reply({ ok: true }); // Hidden field: only bots fill it in.
  const booking = checkBooking(input);
  if (booking.date && (await env.DB.prepare("SELECT 1 AS taken FROM days WHERE day = ?").bind(booking.date).first()))
    throw new Refuse(409, "I’m already booked that day. Please choose another date.");
  await limit(request, "book", { mine: 5, everyone: 200, window: 3_600_000 });
  await env.DB.prepare("INSERT INTO bookings (at, data) VALUES (?, ?)").bind(Date.now(), JSON.stringify(booking)).run();
  return reply({ ok: true }, 201);
});
