import { saveChange } from "@/lib/platform/bookings/save";
import { getCore } from "@/lib/platform/core";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { Refuse, reply, route } from "@/lib/server/http";

/** Cancels a link. It stops working at once. */
export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; link: string }> }) => {
  const { org, id, link } = await params;
  const member = await requireMember(request, org, "write");
  const job = await getCore("jobs", member.org.id, id);
  if (!(await env.DB.prepare("SELECT 1 AS found FROM booking_shares WHERE id = ? AND job_id = ? AND org_id = ?").bind(link, job.id, member.org.id).first())) throw new Refuse(404, "That link is already gone.");
  await saveChange({ member, job, action: "Cancelled a call sheet link", statements: [env.DB.prepare("DELETE FROM booking_shares WHERE id = ? AND job_id = ? AND org_id = ?").bind(link, job.id, member.org.id)] });
  return reply({ ok: true });
});
