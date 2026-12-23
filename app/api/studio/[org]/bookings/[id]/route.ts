import { changesText } from "@/lib/platform/bookings/changes";
import { readBooking, readClient } from "@/lib/platform/bookings/input";
import { bookingFields, editable, loadBooking } from "@/lib/platform/bookings/queries";
import { deleteBooking, modelIds, saveChange, saveDetails } from "@/lib/platform/bookings/save";
import { getCore } from "@/lib/platform/core";
import { needUnchanged } from "@/lib/platform/seen";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  return reply({ booking: await loadBooking(await requireMember(request, org, "read"), id) });
});

export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const { job, fields: before } = await bookingFields(member.org.id, id);
  const input = await readJson(request);
  await needUnchanged(input.seen, editable(before), "booking");
  const after = readBooking(input);
  const client = await readClient(member.org.id, after.client_id, job.client_id);
  const detail = changesText(before, { ...after, client: client?.name ?? null });
  if (!detail) return reply({ ok: true });
  const moved = before.starts_on !== after.starts_on || (before.ends_on ?? before.starts_on) !== after.ends_on;
  await saveChange({
    member, job, action: "Changed the details", detail,
    statements: [
      env.DB.prepare("UPDATE jobs SET title = ?, client_id = ?, starts_on = ?, ends_on = ? WHERE id = ? AND org_id = ?").bind(after.title, after.client_id, after.starts_on, after.ends_on, job.id, member.org.id),
      saveDetails(member.org.id, job.id, after),
    ],
    becomes: moved ? { starts_on: after.starts_on, ends_on: after.ends_on, models: await modelIds(member.org.id, job.id) } : undefined,
  });
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await deleteBooking(member, await getCore("jobs", member.org.id, id));
  return reply({ ok: true });
});
