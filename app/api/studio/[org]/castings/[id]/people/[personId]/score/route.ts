import { scorePerson } from "@/lib/platform/castings/people";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** The signed-in person's own score. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string; personId: string }> }) => {
  const { org, id, personId } = await params;
  await scorePerson(await requireMember(request, org, "write"), id, personId, await readJson(request, 200));
  return reply({ ok: true });
});
