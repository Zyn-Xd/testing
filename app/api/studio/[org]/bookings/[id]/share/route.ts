import { addDays, datesText, todayIn } from "@/lib/platform/bookings/days";
import { MOST } from "@/lib/platform/bookings/input";
import { saveChange } from "@/lib/platform/bookings/save";
import { getCore } from "@/lib/platform/core";
import { day } from "@/lib/platform/input";
import { hashToken, newId, newToken } from "@/lib/platform/secrets";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

/** Makes a private link to the call sheet. This answer is the only time the link can be seen. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const until = day((await readJson(request, 1000)).until, "The last day the link works") as string;
  const today = todayIn(member.org.timezone);
  if (until < today || until > addDays(today, 366)) throw new Refuse(400, "The link can work for up to a year from today.");
  const job = await getCore("jobs", member.org.id, id);
  const live = await env.DB.prepare("SELECT count(*) AS total FROM booking_shares WHERE job_id = ? AND org_id = ? AND expires_on >= ?").bind(job.id, member.org.id, today).first<{ total: number }>();
  if (live && live.total >= MOST.shares) throw new Refuse(409, `A booking can have up to ${MOST.shares} links. Cancel one first.`);
  const token = newToken();
  await saveChange({
    member, job, action: "Made a call sheet link", detail: `Works until ${datesText(until, null)}`,
    statements: [
      env.DB.prepare("DELETE FROM booking_shares WHERE job_id = ? AND org_id = ? AND expires_on < ?").bind(job.id, member.org.id, today),
      env.DB.prepare("INSERT INTO booking_shares (id, org_id, job_id, hash, expires_on, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, job.id, await hashToken(token), until, Date.now()),
    ],
  });
  return reply({ path: `/s/bookings/${token}` }, 201);
});
