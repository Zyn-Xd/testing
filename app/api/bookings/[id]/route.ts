import { requireSignIn } from "@/lib/server/auth";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";
import { checkStatus } from "@/lib/server/validate";
import type { BookingRequest } from "@/lib/types";

type Context = { params: Promise<{ id: string }> };

export const PUT = route(async (request, { params }: Context) => {
  await requireSignIn(request);
  const status = checkStatus((await readJson(request)).status);
  const row = await env.DB.prepare("UPDATE bookings SET status = ? WHERE id = ? RETURNING data").bind(status, Number((await params).id)).first<{ data: string }>();
  if (!row) throw new Refuse(404, "That request is gone.");
  const { date } = JSON.parse(row.data) as BookingRequest;
  const day = status === "booked" ? date : "";
  if (day) await env.DB.prepare("INSERT OR IGNORE INTO days (day) VALUES (?)").bind(day).run();
  return reply({ ok: true, day });
});

export const DELETE = route(async (request, { params }: Context) => {
  await requireSignIn(request);
  const id = Number((await params).id);
  await env.DB.batch([env.DB.prepare("DELETE FROM bookings WHERE id = ?").bind(id), env.DB.prepare("DELETE FROM job_records WHERE booking = ?").bind(id)]);
  return reply({ ok: true });
});
