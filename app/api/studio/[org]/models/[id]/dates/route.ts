import { readDates } from "@/lib/platform/models/read";
import { addDates } from "@/lib/platform/models/records";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  return reply({ id: await addDates(member, id, readDates(await readJson(request, 2000))) }, 201);
});
