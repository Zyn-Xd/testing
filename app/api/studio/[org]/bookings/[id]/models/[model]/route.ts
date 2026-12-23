import { modelIds, saveChange } from "@/lib/platform/bookings/save";
import { dropTravel } from "@/lib/platform/bookings/travel";
import { getCore } from "@/lib/platform/core";
import { whole } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import type { Member } from "@/lib/platform/types";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; model: string }> };

async function find({ org }: Member, id: string, modelId: string) {
  const [job, model, booked] = await Promise.all([getCore("jobs", org.id, id), getCore("models", org.id, modelId), modelIds(org.id, id)]);
  if (!booked.includes(model.id)) throw new Refuse(404, `${model.name} isn’t on this booking.`);
  return { job, model, booked };
}

/** The history says the fee changed but not the amount, because everyone in the workspace can read it. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id, model: modelId } = await params;
  const member = await requireMember(request, org, "money");
  const fee = whole((await readJson(request, 1000)).fee, "The fee in pence", 0, 1_000_000_000);
  const { job, model } = await find(member, id, modelId);
  await saveChange({ member, job, action: "Changed a fee", detail: model.name, statements: [env.DB.prepare("UPDATE job_models SET fee = ? WHERE job_id = ? AND model_id = ? AND org_id = ?").bind(fee, job.id, model.id, member.org.id)] });
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, id, model: modelId } = await params;
  const member = await requireMember(request, org, "write");
  const { job, model, booked } = await find(member, id, modelId);
  await saveChange({
    member, job, action: "Removed a model", detail: model.name,
    statements: [dropTravel(member.org.id, job.id, model.id), env.DB.prepare("DELETE FROM job_models WHERE job_id = ? AND model_id = ? AND org_id = ?").bind(job.id, model.id, member.org.id)],
    becomes: { starts_on: job.starts_on, ends_on: job.ends_on, models: booked.filter((other) => other !== model.id) },
  });
  return reply({ ok: true });
});
