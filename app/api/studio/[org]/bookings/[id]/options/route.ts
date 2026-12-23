import { datesText, todayIn } from "@/lib/platform/bookings/days";
import { holdUntil, modelIds, placeAgain, releaseOptions, saveChange } from "@/lib/platform/bookings/save";
import { getCore } from "@/lib/platform/core";
import { day } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import type { Member } from "@/lib/platform/types";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

async function findOption({ org }: Member, id: string) {
  const job = await getCore("jobs", org.id, id);
  if (job.status !== "option") throw new Refuse(409, "This booking isn’t on option.");
  return job;
}

/** Changes how long the options hold. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const until = day((await readJson(request, 1000)).until, "The day the options end", false);
  if (until && until < todayIn(member.org.timezone)) throw new Refuse(400, "The options can’t end in the past.");
  const job = await findOption(member, id);
  await saveChange({
    member, job, action: "Changed when the options end", detail: until ? datesText(until, null) : "No end date",
    statements: holdUntil(member, job.id, until),
    becomes: { starts_on: job.starts_on, ends_on: job.ends_on, models: await modelIds(member.org.id, job.id) },
  });
  return reply({ ok: true });
});

const change = (action: string, statements: typeof releaseOptions | typeof placeAgain) =>
  route(async (request, { params }: Context) => {
    const { org, id } = await params;
    const member = await requireMember(request, org, "write");
    const input = await readJson(request, 1000);
    const from = day(input.from, "The first day") as string;
    const to = day(input.to, "The last day") as string;
    const job = await findOption(member, id);
    const model = await getCore("models", member.org.id, input.model);
    await saveChange({ member, job, action, detail: `${model.name}, ${datesText(from, to)}`, statements: statements(member, job.id, { model: model.id, from, to }) });
    return reply({ ok: true });
  });

/** Release a model's options for some days, or take them again at the back of the queue. */
export const DELETE = change("Released an option", releaseOptions);
export const POST = change("Placed an option again", placeAgain);
