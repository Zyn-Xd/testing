import { loadHours, saveHourRules, saveHours } from "@/lib/platform/bookings/timesheet";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };
export const GET = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  const { days, rules, people } = await loadHours(await requireMember(request, org, "read"), id);
  return reply({ days, rules, people });
});
/** One model's hours for one day. */
export const POST = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await saveHours(await requireMember(request, org, "write"), id, await readJson(request));
  return reply({ ok: true }, 201);
});
/** What counts as overtime. It changes what is charged, so it needs `money`. */
export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await saveHourRules(await requireMember(request, org, "money"), id, await readJson(request));
  return reply({ ok: true });
});
