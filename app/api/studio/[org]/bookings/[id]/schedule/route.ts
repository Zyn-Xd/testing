import { readSchedule } from "@/lib/platform/bookings/input";
import { saveChange } from "@/lib/platform/bookings/save";
import { getCore } from "@/lib/platform/core";
import { newId } from "@/lib/platform/secrets";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

/** Saves the whole schedule at once. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const schedule = readSchedule((await readJson(request, 80_000)).items);
  const job = await getCore("jobs", member.org.id, id);
  await saveChange({
    member, job, action: "Changed the schedule", detail: schedule.length === 1 ? "1 line" : `${schedule.length} lines`,
    statements: [
      env.DB.prepare("DELETE FROM booking_schedule WHERE job_id = ? AND org_id = ?").bind(job.id, member.org.id),
      ...schedule.map((item) => env.DB.prepare("INSERT INTO booking_schedule (id, org_id, job_id, day, time, what, place) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, job.id, item.day, item.time, item.what, item.place)),
    ],
  });
  return reply({ ok: true });
});
