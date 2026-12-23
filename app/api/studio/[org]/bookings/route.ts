import { filtersFrom, readBooking, readClient } from "@/lib/platform/bookings/input";
import { listBookings } from "@/lib/platform/bookings/queries";
import { saveDetails } from "@/lib/platform/bookings/save";
import { logged } from "@/lib/platform/orgs";
import { newId } from "@/lib/platform/secrets";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Context) => reply(await listBookings(await requireMember(request, (await params).org, "read"), filtersFrom(request))));

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "write");
  const fields = readBooking(await readJson(request));
  await readClient(member.org.id, fields.client_id);
  const id = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO jobs (id, org_id, client_id, title, starts_on, ends_on, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, fields.client_id, fields.title, fields.starts_on, fields.ends_on, now, now),
    saveDetails(member.org.id, id, fields),
    env.DB.prepare("INSERT INTO booking_history (id, org_id, job_id, user_id, action, created_at) VALUES (?, ?, ?, ?, 'Added the booking', ?)").bind(newId(), member.org.id, id, member.user.id, now),
    logged(member, "Added a booking", fields.title, id),
  ]);
  return reply({ id }, 201);
});
