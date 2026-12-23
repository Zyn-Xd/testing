import { todayIn } from "@/lib/platform/bookings/days";
import { holdUntil, modelIds, saveChange } from "@/lib/platform/bookings/save";
import { statuses, statusNames, whyNot } from "@/lib/platform/bookings/status";
import { getCore } from "@/lib/platform/core";
import { day, oneOf, text } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

/** Moves a booking to another status. `from` is what the person saw, so an old page can't undo someone else's move. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request, 4000);
  const job = await getCore("jobs", member.org.id, id);
  const to = oneOf(input.to, statuses, "The status");
  if (oneOf(input.from, statuses, "The status now") !== job.status) throw new Refuse(409, `Someone else already moved this booking to ${statusNames[job.status].toLowerCase()}.`);
  const today = todayIn(member.org.timezone);
  const until = to === "option" ? day(input.until, "The day the options end", false) : null;
  if (until && until < today) throw new Refuse(400, "The options can’t end in the past.");
  const reason = text(input.reason, "The reason", 300, false);
  const models = await modelIds(member.org.id, job.id);
  const problem = whyNot({ from: job.status, to, starts_on: job.starts_on, ends_on: job.ends_on, models: models.length, today });
  if (problem) throw new Refuse(409, problem);
  await saveChange({
    member, job, action: `Moved to ${statusNames[to].toLowerCase()}`, detail: reason,
    statements: [
      env.DB.prepare("UPDATE jobs SET status = ? WHERE id = ? AND org_id = ?").bind(to, job.id, member.org.id),
      ...(to === "option" ? holdUntil(member, job.id, until) : []),
    ],
    becomes: { starts_on: job.starts_on, ends_on: job.ends_on, models },
  });
  return reply({ ok: true });
});
