import { requireMember } from "@/lib/platform/session";
import { getLesson } from "@/lib/platform/training/guides";
import { markTry } from "@/lib/platform/training/own";
import { readJson, reply, route } from "@/lib/server/http";

/** Marks the questions in the agency's preview. Nothing is kept. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "read");
  await getLesson(member.org.id, id);
  return reply(await markTry(member.org.id, id, await readJson(request, 10_000)));
});
