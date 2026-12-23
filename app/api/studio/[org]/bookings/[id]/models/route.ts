import { MOST } from "@/lib/platform/bookings/input";
import { modelIds, saveChange } from "@/lib/platform/bookings/save";
import { getCore } from "@/lib/platform/core";
import { whole } from "@/lib/platform/input";
import { can } from "@/lib/platform/permissions";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request, 1000);
  if (input.fee !== undefined && !can(member.role, "money")) throw new Refuse(403, "Your role doesn’t allow setting fees.");
  const fee = input.fee === undefined ? 0 : whole(input.fee, "The fee in pence", 0, 1_000_000_000);
  const job = await getCore("jobs", member.org.id, id);
  const model = await getCore("models", member.org.id, input.model);
  if (model.status === "archived") throw new Refuse(409, `${model.name} is archived.`);
  const booked = await modelIds(member.org.id, job.id);
  if (booked.includes(model.id)) throw new Refuse(409, `${model.name} is already on this booking.`);
  if (booked.length >= MOST.models) throw new Refuse(409, `A booking can have up to ${MOST.models} models.`);
  await saveChange({
    member, job, action: "Added a model", detail: model.name,
    statements: [env.DB.prepare("INSERT INTO job_models (job_id, model_id, org_id, fee) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").bind(job.id, model.id, member.org.id, fee)],
    becomes: { starts_on: job.starts_on, ends_on: job.ends_on, models: [...booked, model.id] },
  });
  return reply({ ok: true }, 201);
});
