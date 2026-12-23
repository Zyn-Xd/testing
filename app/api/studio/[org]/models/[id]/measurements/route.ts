import { readMeasurements } from "@/lib/platform/models/read";
import { saveMeasurements } from "@/lib/platform/models/records";
import { todayIn } from "@/lib/platform/models/rules";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await saveMeasurements(member, id, readMeasurements(await readJson(request, 2000), todayIn(member.org.timezone)));
  return reply({ ok: true });
});
