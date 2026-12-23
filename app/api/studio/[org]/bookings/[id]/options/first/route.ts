import { datesText } from "@/lib/platform/bookings/days";
import { moveFirst, saveChange } from "@/lib/platform/bookings/save";
import { getCore } from "@/lib/platform/core";
import { day } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

/** Puts a model's option ahead of the others for some days, such as when the first client gives up their place by phone. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request, 1000);
  const from = day(input.from, "The first day") as string;
  const to = day(input.to, "The last day") as string;
  const job = await getCore("jobs", member.org.id, id);
  if (job.status !== "option") throw new Refuse(409, "This booking isn’t on option.");
  const model = await getCore("models", member.org.id, input.model);
  await saveChange({ member, job, action: "Moved an option to first", detail: `${model.name}, ${datesText(from, to)}`, statements: moveFirst(member, job.id, { model: model.id, from, to }) });
  return reply({ ok: true });
});
